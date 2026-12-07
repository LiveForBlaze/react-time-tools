# react-time-tools v1.0 — точные таймеры

Дата: 2026-12-07. Статус: дизайн утверждён, ждёт ревью спецификации.

## 1. Цель

Превратить `react-time-tools` из размытого «набора хуков про время» в узкую библиотеку
с одним обещанием: **drift-free, SSR-safe time hooks for React**.

Прямой конкурент — `react-timer-hook` (около 890 тыс. скачиваний в месяц). У
`react-time-tools` сейчас 68 скачиваний в месяц и 0 звёзд, поэтому API ломаем свободно
и выпускаем сразу 1.0.0.

Второй адресат — кодинг-агенты: они должны находить библиотеку и применять её
правильно с первой попытки.

## 2. Исходное состояние

- На npm опубликована 0.2.6, в репозитории 0.2.14. Теги `v0.2.8`–`v0.2.14` на GitHub
  есть, секрет `NPM_TOKEN` создан 2025-05-09, но записей о запусках workflow не
  сохранилось, так что причину сбоя по логам установить нельзя.
- В опубликованном пакете нет `.d.ts`, хотя `package.json` на него ссылается.
- README описывает `useInterval`, которого нет в коде.
- Нет тестов, LICENSE, `exports`, конфигурации ESLint.
- Баги в хуках перечислены в разделе 8 как регрессионные тесты.

## 3. Общие правила для всех хуков

Правила 1–3 и 6–7 относятся к хукам, которые возвращают значение времени.
`useInterval` и `useTimeout` — тонкие обёртки над `setInterval` и `setTimeout`, к ним
применимы только правила 4 и 5.

1. **Источник времени один:** `Date.now()`. Значения вычисляются из разницы моментов
   времени, а не из числа сработавших тиков. Спящая вкладка или задержанный таймер
   не дают накопленной ошибки.
2. **Пробуждение по расписанию.** Хук ставит `setTimeout` ровно на тот момент, когда
   его значение изменится, а не опрашивает время с фиксированным шагом. При
   возврате вкладки в видимое состояние (`visibilitychange`) значение пересчитывается
   немедленно. Задержка ограничивается сверху 2^31−1 мс.
3. **Общий примитив, а не общий таймер.** Логика из пункта 2 живёт в одном внутреннем
   модуле. Единого глобального таймера нет: у хуков разные моменты пробуждения.
4. **Стабильные ссылки.** Все функции, которые возвращает хук, не меняют ссылку
   между рендерами. Объекты в результате (`Date`, `parts`, `laps`) сохраняют ссылку,
   пока их значение не изменилось.
5. **Колбэки пользователя** (`onEnd`, `onReach`, `callback`) хранятся в ref. Смена
   ссылки на колбэк не перезапускает таймер; вызывается всегда последняя версия.
   Колбэки не вызываются внутри state-updater и срабатывают один раз в StrictMode.
6. **Контракт SSR.** Всё, что зависит от текущего времени, равно `null` при серверном
   рендере и во время гидрации, а сразу после гидрации получает реальное значение.
   В клиентском приложении без гидрации значение реальное уже на первом рендере.
   Реализация — `useSyncExternalStore` с `getServerSnapshot`, возвращающим `null`.
   Хуки, чьё начальное состояние не зависит от часов (`useCountdown`, `useStopwatch`),
   `null` не возвращают.
7. **Лишних рендеров нет.** Снимок в `useSyncExternalStore` — это уже вычисленное
   значение (строка, число, boolean). Если оно не изменилось, рендера не будет.
8. **Невалидные данные.** Невалидная дата (`NaN`) даёт `null` и не ставит таймеров:
   даты часто приходят из API. Невалидная строка `"HH:mm"` или часовой пояс бросают
   `RangeError`: это ошибка программиста.

## 4. Публичный API

Требования: React ≥ 18, без runtime-зависимостей. Экспортируются все типы опций и
результатов (`UseCountdownOptions`, `UseCountdownResult` и так далее).

### 4.1 Общий тип

```ts
interface TimeParts {
  days: number;
  hours: number;        // 0–23
  minutes: number;      // 0–59
  seconds: number;      // 0–59
  milliseconds: number; // 0–999
}
```

### 4.2 `useInterval(callback, delayMs)`

```ts
function useInterval(callback: () => void, delayMs: number | null): void;
```

Обёртка над `setInterval`. `null` останавливает. Смена `delayMs` перезапускает
интервал, смена `callback` — нет.

### 4.3 `useTimeout(callback, delayMs)`

```ts
function useTimeout(callback: () => void, delayMs: number | null): void;
```

Один вызов через `delayMs` после монтирования. `null` отменяет. Смена `delayMs`
перезапускает отсчёт, смена `callback` — нет.

### 4.4 `useNow(options?)`

```ts
function useNow(options?: { intervalMs?: number }): Date | null;
```

Текущее время. `intervalMs` по умолчанию 1000. Обновления выровнены по границам
интервала: при 1000 мс значение меняется ровно на смене секунды. Форматирование
не входит в хук — для него используется `Intl.DateTimeFormat`.

### 4.5 `useTimeUntil(target, options?)`

```ts
function useTimeUntil(
  target: Date | number,
  options?: { intervalMs?: number; onReach?: () => void }
): {
  remainingMs: number | null;
  parts: TimeParts | null;
  isReached: boolean;
};
```

Обратный отсчёт до момента времени. Паузы нет: дедлайн нельзя приостановить.

- `remainingMs` округляется вверх до `intervalMs` (по умолчанию 1000) и не уходит
  ниже 0. `parts` — это `toTimeParts(remainingMs)`.
- `target` сравнивается по числовому значению, поэтому инлайновый `new Date(x)`
  не сбрасывает таймер.
- `onReach` вызывается один раз, когда время пересекает `target`, пока хук
  смонтирован. Если `target` уже в прошлом на момент монтирования, `onReach` не
  вызывается, а `isReached` равен `true`. Смена `target` взводит `onReach` заново.
- Пока время неизвестно (SSR, гидрация) или `target` невалиден: `remainingMs` и
  `parts` равны `null`, `isReached` равен `false`.

### 4.6 `useCountdown(options)`

```ts
function useCountdown(options: {
  durationMs: number;
  autoStart?: boolean;   // по умолчанию false
  intervalMs?: number;   // по умолчанию 1000
  onEnd?: () => void;
}): {
  remainingMs: number;
  parts: TimeParts;
  isRunning: boolean;
  isFinished: boolean;
  start: () => void;
  pause: () => void;
  reset: (durationMs?: number) => void;
};
```

Отсчёт заданной длительности с паузой.

- Первый рендер детерминирован: `remainingMs === durationMs`, поэтому `null` не нужен.
- Во время работы хранится момент окончания; `remainingMs` — разница между ним и
  `Date.now()`, округлённая вверх до `intervalMs`. Отсчёт с 10 секунд показывает
  10, 9, …, 1, 0.
- `start()` запускает или продолжает. Ничего не делает, если отсчёт уже идёт или
  завершён.
- `pause()` фиксирует оставшееся время.
- `reset(durationMs?)` останавливает и возвращает к полной длительности. Вызовы
  `reset(); start();` подряд перезапускают отсчёт.
- `onEnd` вызывается один раз за запуск, когда остаток достигает 0.
- Смена `durationMs` во время жизни компонента не влияет на текущий запуск и
  применяется при следующем `reset()`.

### 4.7 `useStopwatch(options?)`

```ts
function useStopwatch(options?: {
  autoStart?: boolean;  // по умолчанию false
  intervalMs?: number;  // по умолчанию 100
}): {
  elapsedMs: number;
  parts: TimeParts;
  laps: number[];       // elapsedMs на момент каждого круга
  isRunning: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  addLap: () => void;
};
```

- `elapsedMs` — точное значение на момент последнего обновления, без округления.
- `addLap()` записывает точное время на момент вызова, а не последнее отрисованное.
- `reset()` останавливает, обнуляет время и очищает круги.

### 4.8 `useTimeAgo(date, options?)` и `formatTimeAgo`

```ts
interface TimeAgoOptions {
  locale?: string | string[];            // по умолчанию локаль среды
  numeric?: "auto" | "always";           // по умолчанию "auto"
  style?: "long" | "short" | "narrow";   // по умолчанию "long"
}

function useTimeAgo(date: Date | number, options?: TimeAgoOptions): string | null;

function formatTimeAgo(
  date: Date | number,
  options?: TimeAgoOptions & { now?: Date | number }
): string | null;
```

- Текст строит `Intl.RelativeTimeFormat`. Поддерживаются прошлые и будущие даты.
- Единицы: секунды (до 60 с), минуты (до 60 мин), часы (до 24 ч), дни (до 30 дней),
  месяцы (до 365 дней, 30 дней в месяце), годы. Значение усекается к нулю: 90 секунд
  назад — это «1 minute ago».
- Хук пробуждается ровно в момент, когда текст должен измениться.
- `date` сравнивается по числовому значению.
- `formatTimeAgo` — чистая функция для использования вне React и на сервере.

### 4.9 `useTimeWindow(options)`

```ts
function useTimeWindow(options: {
  start: string;      // "HH:mm", 24-часовой формат
  end: string;        // "HH:mm"
  timeZone?: string;  // IANA; по умолчанию локальный пояс
}): boolean | null;
```

Попадает ли текущее время в ежедневное окно.

- `start` включается, `end` — нет.
- Если `start` позже `end`, окно переходит через полночь (`"22:00"`–`"06:00"`).
- Если `start` равен `end`, окно пустое и результат `false`.
- Время в поясе берётся через `Intl.DateTimeFormat`. Хук пробуждается в начале каждой
  минуты; рендер происходит только при смене результата. Так переходы на летнее
  время обрабатываются без отдельной логики.
- Абсолютные диапазоны дат не поддерживаются: для них достаточно `useNow`.

### 4.10 `useSimulatedClock(options?)`

```ts
function useSimulatedClock(options?: {
  initialSpeed?: number;    // по умолчанию 1
  startAt?: Date | number;  // по умолчанию текущее время
  intervalMs?: number;      // реальный интервал обновления, по умолчанию 1000
}): {
  time: Date | null;
  speed: number;
  setSpeed: (speed: number) => void;
};
```

Часы, идущие с множителем скорости.

- `setSpeed` фиксирует текущее симулированное время как новую точку отсчёта, поэтому
  смена скорости не вызывает скачка.
- Скорость 0 останавливает часы, отрицательная ведёт их назад.
- `time` равен `null` при SSR и гидрации, только если `startAt` не задан.

### 4.11 `toTimeParts(ms)`

```ts
function toTimeParts(ms: number): TimeParts;
```

Чистая функция. Отрицательные значения считаются нулём.

### 4.12 Удаляется

| Хук | Замена |
|---|---|
| `useDebouncedTime` | `useDebounce` из любого общего пакета хуков |
| `useTimeScheduler` | `useInterval` |
| `useCurrentTime` | `useNow` и `Intl.DateTimeFormat` |
| `useTimeComparison` | `useTimeWindow` |
| `useTimeSpeed` | `useSimulatedClock` |
| `useTimeoutEffect` | `useTimeout` |

## 5. Структура кода

```
src/
  index.ts              # только реэкспорт публичного API
  core/                 # чистые функции, без React
    timeParts.ts        # toTimeParts
    timeAgo.ts          # formatTimeAgo и расчёт момента следующей смены текста
    timeWindow.ts       # разбор "HH:mm", проверка окна, время в поясе
    wakeups.ts          # цепочка setTimeout и visibilitychange
  internal/             # внутренние хуки, не экспортируются
    useClockValue.ts    # useSyncExternalStore поверх wakeups, контракт SSR
    useLatest.ts        # ref с последней версией колбэка
  hooks/                # по файлу на публичный хук
```

Тесты лежат рядом с кодом (`*.test.ts`, `*.test.tsx`) и в сборку не попадают.

## 6. Упаковка

- Сборка: `tsdown`, выход — ESM, CJS и `.d.ts` для обоих форматов. UMD убирается.
  Актуальность инструмента и его конфигурации проверяется по документации при
  составлении плана.
- `package.json`: `"type": "module"`, карта `exports` с условием `types`, `main`,
  `module`, `types`, `"sideEffects": false`, `files: ["dist", "llms.txt"]`,
  `peerDependencies.react: ">=18"`.
- Из `devDependencies` уходят `vite`, `@vitejs/plugin-react`, `rollup`,
  `eslint-plugin-react-refresh`. Файл `vite.config.ts` удаляется.
- Добавляются `LICENSE` (MIT), `CHANGELOG.md`, `eslint.config.js`
  (typescript-eslint и `eslint-plugin-react-hooks`).
- Скрипты: `build`, `test`, `typecheck`, `lint`, `check:package`
  (`publint` и `@arethetypeswrong/cli --pack`).
- `description` и `keywords` приводятся в соответствие с новым позиционированием.

## 7. CI и публикация

- `ci.yml` — на push и pull request: lint, typecheck, тесты в матрице React 18 и 19,
  сборка, `check:package`.
- `publish.yml` — на тег `v*.*.*`: сверка версии тега с `package.json`, тесты, сборка,
  `npm publish --provenance --access public`.
- Авторизация — npm trusted publishing (OIDC), без долгоживущего токена. Токен от
  мая 2025 года, скорее всего, уже недействителен; это проверяется при настройке.
  Trusted publishing требует разовой настройки на npmjs.com владельцем пакета.
- Старый `publish-to-npm.yml` с обходом для rollup удаляется.

## 8. Тестирование

Vitest, jsdom, `@testing-library/react`, фейковые таймеры. Сначала пишется падающий
тест, затем реализация.

Регрессионные тесты на баги версии 0.2:

| Хук | Проверка |
|---|---|
| `useCountdown` | Системное время прыгает вперёд без срабатывания таймеров, затем `visibilitychange` — остаток верный |
| `useCountdown` | `onEnd` вызывается один раз в StrictMode |
| `useCountdown` | Смена ссылки на `onEnd` не перезапускает отсчёт |
| `useInterval`, `useTimeout` | Инлайновый колбэк при частых рендерах не сбрасывает таймер |
| `useStopwatch` | Ссылки на `start`, `pause`, `reset`, `addLap` не меняются между обновлениями |
| `useStopwatch` | `addLap` записывает точное время, а не последнее отрисованное |
| `useTimeAgo` | Будущие даты, единственное и множественное число, несколько локалей |
| `useTimeAgo` | Инлайновый `new Date(x)` не сбрасывает таймер |
| `useTimeWindow` | Окно через полночь, часовой пояс, границы окна |
| `useTimeWindow` | В клиентском приложении первый рендер уже верный |
| `useSimulatedClock` | `setSpeed` не вызывает скачка времени |
| `useNow` | `renderToString` даёт `null`; гидрация проходит без предупреждений |

Кроме них — обычные тесты поведения каждого хука по разделу 4 и чистых функций
из `core/`.

## 9. Слой для ИИ

- **JSDoc** на каждом экспорте: описание в одну строку, `@param`, `@returns`,
  `@example` с рабочим кодом, пометка о поведении при SSR. Комментарии попадают в
  `.d.ts`, который агенты читают в `node_modules`.
- **`llms.txt`** в корне репозитория и в npm-пакете: назначение библиотеки, все
  сигнатуры, по одному примеру на хук, правила выбора хука под задачу.
- **README** на английском по одному шаблону для каждого хука: сигнатура, один
  копируемый пример, подводные камни. Плюс таблица «какой хук выбрать», сравнение с
  `react-timer-hook` и таблица миграции с 0.x.

## 10. Что не входит

- shadcn-registry и демо-сайт.
- Отдельный framework-agnostic пакет.
- Форматирование длительностей и дат.
- Debounce и throttle.
- Temporal API.
- Публикация 1.0.0 и продвижение: тег пушит и настраивает trusted publishing
  владелец пакета.

## 11. Критерии готовности

- Все тесты проходят на React 18 и 19.
- `publint` и `arethetypeswrong` не находят проблем.
- `npm pack` содержит ESM, CJS, типы, `llms.txt`, README и LICENSE.
- Каждый экспорт имеет JSDoc с примером.
- README не упоминает ничего, чего нет в сборке.
