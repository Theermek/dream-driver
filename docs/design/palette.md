# Палитра сцены (canvas)

Источник истины — переменные `--scene-*` в `docs/design/tokens.css`. Значения ниже скопированы оттуда без изменений.
Чтобы цвета сцены и интерфейса не расходились, сцена читает их из CSS при старте (`getComputedStyle(document.documentElement)`)
в одном месте, а не дублирует HEX в коде.

| Элемент | Переменная | HEX |
|---|---|---|
| Небо (верх) | `--scene-sky` | `#2B2752` |
| Небо у горизонта | `--scene-sky-horizon` | `#3B3468` |
| Звёзды | `--scene-stars` | `#E9E4FF` |
| Луна | `--scene-moon` | `#F6E7C1` |
| Дальние холмы | `--scene-hills-far` | `#352F60` |
| Земля (заливка) | `--scene-ground` | `#474079` |
| Кромка земли | `--scene-ground-edge` | `#9A8DDB` |
| Корпус машины | `--scene-car-body` | `#F4A6B8` |
| Кабина | `--scene-car-cabin` | `#E58FA4` |
| Окно | `--scene-car-window` | `#CFE3F5` |
| Колесо (шина) | `--scene-wheel` | `#17142B` |
| Колесо (диск) | `--scene-wheel-hub` | `#C9C3E6` |
| Ящик | `--scene-crate` | `#E8C58F` |
| Кромка ящика | `--scene-crate-edge` | `#B38A57` |
| Флаг финиша | `--scene-flag` | `#8EE3C8` |
| Флагшток | `--scene-flag-pole` | `#E9E4FF` |

## Экраны

Скриншоты и разметка каждого экрана — в `docs/design/screens/`:

| Экран | Десктоп 1280×720 | Телефон 844×390 |
|---|---|---|
| Главное меню | `01-menu-desktop` | `01-menu-phone` |
| Заезд (HUD) | `02-race-desktop` | `02-race-phone` |
| Итоги заезда | `03-results-desktop` | `03-results-phone` |
| Гараж | `04-garage-desktop` (хватает монет) | `04-garage-phone` (не хватает монет) |
| Токены и палитра | `00-tokens` | — |

Для каждого экрана есть `.png` (как выглядит) и `.html` (разметка и стили; встроенные шрифты заменены на `EMBEDDED-FONT`).

## Шрифт

Nunito (Google Fonts, SIL OFL) с системным фолбэком — см. `--font` в `tokens.css`.
