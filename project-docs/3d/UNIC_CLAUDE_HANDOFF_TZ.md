# ТЗ для Claude: доработка 3D-ассетов (GLB) и оптического стекла UNIC

**Контекст проекта:**  
В Mini App уже внедрён лёгкий real-time 3D-движок (`public/unic-3d.js` → `public/unic-3d.bundle.js`) на базе `Three.js` с одним общим WebGL-контекстом, блиттингом в 2D-слоты, защитой для software WebGL (`isSoftwareGl`), spring-физикой на нажатия/свайпы и синхронизацией палитр с `public/theme-system-v1.js` (включая тему 2026 года `teal2026`).  
Слои Liquid Glass разделены на 3 уровня в `public/cosmic-v21.css` (размытие оставлено только на плавающих элементах и hero-панелях).

Что **НЕ нужно** переделывать с нуля: логику расписания, воркер, `app.js`, базовый WebGL-рендерер, систему тем и текущие 255 автотестов.

---

## Задача 1 — Скульптурный экспорт реальных `.glb` из Blender (`bpy`)

Если есть исходник `UNIC_v3_draft.blend`, подготовь финальные web-оптимизированные модели в `public/assets/3d/`:

- `ribbon.glb` — фирменная однослойная лента `UNIC_Ribbon` (приоритет P0);
- `campus.glb` — архитектурная композиция `UNIC_Campus`;
- `orbit.glb` — орбитальные кольца + сфера;
- `crystal.glb` — гранёный кристалл;
- `flow.glb` — текучая скульптурная волна;
- `winter-crystal.glb` — 6-лучевая ледяная форма.

### Жёсткие технические требования к `.glb`
1. **Полигонаж:** от `4 000` до `18 000` треугольников на модель (без high-poly Subdivision 4+).
2. **Масштаб и Pivot:** нормализовать bounding box так, чтобы максимальная сторона = `1.0`, а `origin` находился в геометрическом центре `(0, 0, 0)`. Все трансформации (`Scale`, `Rotation`) применены (`Ctrl+A`).
3. **Материалы:** только чистый PBR `Principled BSDF` без внешних текстур или с текстурами не крупнее `512x512`. Использовать понятные имена материалов (`M_UNIC_BlueGlass`, `M_UNIC_SatinMetal`, `M_UNIC_GoldAccent`, `M_UNIC_TealGlow`), чтобы `public/unic-3d.js` мог автоматически перекрашивать их при смене темы пользователя.
4. **Сжатие и вес:** экспорт в `.glb` с Draco-компрессией (`quantize_position = 12`, `quantize_normal = 10`), итоговый вес каждого файла — **не более 250 КБ**.
5. **Опциональные анимации:** если добавляются клипы анимации в `.glb`, использовать строго 2 коротких зацикливаемых/импульсных клипа: `Idle` и `Impulse`.
6. **Артефакт сдачи:** приложить воспроизводимый Python-скрипт для Blender (`tools/blender_export_glb.py`) и таблицу фактического веса/треугольников.

---

## Задача 2 — Кастомный шейдер стекла и Liquid-преломление (расширение `window.Unic3D`)

Расширить визуальное качество уже созданных Three.js-материалов и Liquid Glass без падения FPS на мобильных устройствах.

### Контракт подключения к существующему движку
В `public/unic-3d.js` уже открыт публичный API:
- `window.Unic3D.registerMaterialPreset((mats, theme, isSoftwareGl) => { ... })` — сюда передаются `{ primaryGlass, crystalGlass, satinMetal, goldAccent, tealGlow }` и объект активной темы `{ appearance, palette, accent, accentStrong, deep, gold, teal }`.
- `window.Unic3D.registerModel(kind, (mats) => THREE.Group)` — регистрация модели с методом `group.userData.update(t, dt, animState)`.

### Что нужно реализовать в отдельном файле `public/unic-3d-shaders.js`
1. **Оптическая дисперсия / Fresnel-кант (`onBeforeCompile`)**:
   - Расширить `mats.crystalGlass` и `mats.primaryGlass` через `material.onBeforeCompile` (не заменять на unlit `ShaderMaterial`, чтобы сохранились PBR-блики `RoomEnvironment`).
   - Добавить мягкий скользящий Fresnel-перелив по краям геометрии, завязанный на `theme.accentStrong` и `theme.teal`.
   - При `isSoftwareGl === true` шейдерную вставку **пропускать**, чтобы не нагружать CPU-рендеринг.
2. **Улучшение Liquid Glass (только CSS/SVG для floating-хрома)**:
   - Сделать тонкий подвижный specular-блик (реакция на скролл/pointer без постоянного `requestAnimationFrame` на DOM-карточках) для `.tabbar`, `.date-title`, `.v21-spot.is-now` и `.calendar-sheet`.
   - Запрещено добавлять `backdrop-filter` на длинные списки пар (`.d2-slot`, `.w2-day`, `.x2-item`, `.lesson`).
3. **Загрузчик `.glb` (только когда файлы физически добавлены в `public/assets/3d/*.glb`)**:
   - Не делать запросов к отсутствующим `.glb` (в проекте действует правило **Zero 404**). Подгрузку через `GLTFLoader` + `DRACOLoader` включать только по явному списку существующих локальных ассетов с fallback на встроенные процедурные модели `public/unic-3d.js`.

---

## Правила совместимости и приёмки кода
1. Код клиентской части должен собираться через `esbuild` в классический IIFE (`target: 'chrome58'`, ES2017) внутри `tools/build-client.mjs` — **никаких** `<script type="module">` в `public/index.html`.
2. Обязательная проверка после любых изменений:
   ```bash
   npm run build && npm run lint && npm test
   ```
3. Проверить в браузере переключение всех тем (особенно `Морской 2026` / `teal2026` в светлом и тёмном режимах), режим `prefers-reduced-motion: reduce`, открытие календаря, экранов пустого расписания и ошибки сети.
