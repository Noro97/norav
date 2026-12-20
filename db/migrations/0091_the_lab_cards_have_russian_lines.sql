-- =============================================================================
-- norav CMS · 0091 · The Lab's cards have Russian lines
--
-- Nothing here is live until a release publishes it.
--
-- The home page shows the Lab's exhibits on a belt of cards since 0088, and a card
-- opens on its line. Ten of the thirteen had no Russian line, so /ru showed the
-- English one, and the other three still said what those exhibits were before they
-- changed. The owner approved these thirteen on 2026-12-20. The Lab itself stays in
-- English, and so do the exhibits' names.
--
-- Each is recorded as reviewed against the English line beside it, so the
-- Translations screen lists it as ready. A Russian line someone has written since
-- stays, and so does its review. A second run changes nothing, and a database
-- without these rows is left as it was.
-- =============================================================================

with lines (slug, line) as (values
  ('slow-query',
   $line$Почему список открывался мгновенно, а с ростом числа заказов начал тормозить? Выберите индекс и повторите запрос: настоящий Postgres в браузере посчитает прочитанные строки и цену индекса.$line$),
  ('lost-edits',
   $line$Двое правят один список, у одного нет связи. Отправьте список целиком, и правки одного из них пропадут. Объедините изменения, и всё останется. Сравните оба способа на одних и тех же правках.$line$),
  ('thermal',
   $line$Светлые крыши, деревья или ветровой коридор: что охладит какую улицу? Раскрасьте сгенерированный район, и модель за секунды покажет температуру поверхностей.$line$),
  ('camera',
   $line$Какая часть кадра будет резкой? Меняйте диафрагму, фокусное расстояние и фокус: модель тонкой линзы покажет глубину резкости в числах и в видоискателе.$line$),
  ('legal',
   $line$Ответы ИИ приходят потоком, а страница не прыгает: каждая ячейка держит место под ответ ещё до первого слова, и браузер тут же измеряет сдвиг вёрстки.$line$),
  ('qr-tree',
   $line$Дерево с кроной из рабочего QR-кода: введите ссылку, посмотрите сверху и скачайте SVG или PNG. Тест считывает ссылку с каждого рендера.$line$),
  ('modulor',
   $line$Напечатается ли постер таким, как на экране? Введите слово и выгрузите лист A4 в миллиметрах: все буквы в кривых, и типографии не понадобится шрифт.$line$),
  ('aero',
   $line$Почему крыло создаёт подъёмную силу и что будет, если наклонить его слишком сильно? Наклоните его, замените цилиндром или нарисуйте свою форму: ответит двумерная модель потока.$line$),
  ('hands-free',
   $line$Управляйте экраном, не касаясь его: укажите, чтобы навести, сведите пальцы, чтобы нажать, ведите, чтобы перетащить. Нужна одна веб-камера, модель руки работает в браузере.$line$),
  ('showroom',
   $line$Где в машине стоит деталь и что снять, чтобы до неё добраться? Нажмите Battery: машина раскроется, покажет батарею и перечислит, что снять сначала.$line$),
  ('cellforge',
   $line$Как молекулы собираются в капли, у которых нет стенок? Двигайте один ползунок: миллион смоделированных молекул соберётся в капли, а без притяжения растворится. Считает ваша видеокарта.$line$),
  ('voice-booth',
   $line$Голосовое из шумной комнаты тяжело слушать. Запишите своё или выберите файл и сравните до и после очистки на одной громкости. Ничего никуда не загружается.$line$),
  ('arcade',
   $line$Для ежедневного испытания обычно нужен сервер. Здесь уровни строятся из сегодняшней даты: три игры одинаковы на всех устройствах, а ваш рекорд остаётся у вас.$line$)
), written as (
  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', jsonb_build_object('line', n.line), 'ready'
    from entries e
    join lines n on n.slug = e.slug
   where e.collection = 'lab'
     and e.deleted_at is null
  on conflict (entry_id, locale) do update
     set data = entry_translations.data || excluded.data,
         status = excluded.status
   -- Only where there is no line yet, or one of the three from before.
   where coalesce(entry_translations.data ->> 'line', '') in (
     '',
     $line$Тепло и воздушные потоки города, смоделированные в браузере, а сам город генерируется в Web Worker.$line$,
     $line$Камера на верстаке: фокусное расстояние, диафрагма и фокус управляют моделью тонкой линзы и живой глубиной резкости.$line$,
     $line$Интерфейсный этюд рабочего пространства для проверки договоров, с живым потоком hex-данных и раскладкой, которая упаковывает себя сама.$line$
   )
  returning entry_id
), saved as (
  update entries set version = version + 1 where id in (select entry_id from written)
)
insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at)
select 'entry', t.entry_id::text, 'ru', t.data, now()
  from entry_translations t
 where t.locale = 'en'
   and t.entry_id in (select entry_id from written)
on conflict (unit_type, unit_id, locale) do update
   set source = excluded.source,
       reviewed_at = excluded.reviewed_at,
       reviewed_by = null;
