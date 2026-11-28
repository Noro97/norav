-- =============================================================================
-- norav CMS · 0042 · The site in Russian
--
-- S12's Russian copy, written as drafts. Nothing here is live until a release
-- publishes it, and the owner reviews it on the finished pages first (D23).
--
-- Every section on a published page, the menu, the experience and Lab entries, and
-- every page's title and description get a Russian row, translated from the
-- English that version 33 publishes (D13). A row holds only what is translated:
-- names, addresses, numbers and the job titles stay as English writes them, and
-- reach Russian by the locale fallback, so a later change to them in English
-- reaches both. The first post stays in English; /ru shows it with a note.
--
-- Hidden sections keep whatever Russian they had. A second run writes the same
-- rows again. A database with no site yet, like the one the schema tests build
-- before their fixtures, is left as it was.
-- =============================================================================

-- An experience entry's period becomes copy: months are words, and Russian names
-- them differently. It moves from the entry's data into its English row, where a
-- Russian row can translate it; publish still puts it under the same key. On any
-- database, and a second run finds nothing left to move.
update entry_translations t
   set data = t.data || jsonb_build_object('period', e.data -> 'period')
  from entries e
 where t.entry_id = e.id and e.collection = 'experience' and t.locale = 'en' and e.data ? 'period';
update entries e
   set data = e.data - 'period'
 where e.collection = 'experience' and e.data ? 'period'
   and exists (select 1 from entry_translations t where t.entry_id = e.id and t.locale = 'en' and t.data ? 'period');

-- Content means a seeded or imported site, which always has a hero.
create temporary table before as
  select exists (select 1 from blocks where type = 'hero' and deleted_at is null) as has_content;

do $migration$
begin
if not (select has_content from pg_temp.before) then
  return;
end if;

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"sub": "Я пишу на JavaScript и TypeScript с 2018 года. В MTS Web Services я построил дизайн-систему из 200+ компонентов, которой пользовались 15+ команд. В Proof App я один сделал весь продукт, включая бэкенд на Postgres.", "eyebrow": "Норайр Аветисян · Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js", "headline": [{"text": "Масштабные интерфейсы"}, {"text": "и системы под ними."}], "availability": "Открыт к ролям senior fullstack в продуктовых компаниях EU/US, удалённо · Ереван, UTC+4", "primaryLabel": "Смотреть работы", "secondaryLabel": "Написать мне"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'hero' and b.anchor_id = 'hero' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"label": "В цифрах", "stats": [{"label": "лет на JavaScript и TypeScript", "source": "С августа 2018"}, {"label": "пользователей в месяц в экосистеме моей дизайн-системы", "source": "MTS Web Services"}, {"label": "одновременных сессий без единого рассинхрона состояния", "source": "Appfox, iGaming-портал"}, {"label": "миграций Postgres, 40+ таблиц с row-level security", "source": "Proof App, сделан в одиночку"}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'impact_strip' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Продукты, которые я сделал от начала до конца.", "ctaLabel": "Читать кейс", "cardLabel": "Кейс", "sectionLabel": "Кейсы"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'work_index' and b.anchor_id = 'case-studies' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"intro": "Это демо, а не клиентские проекты. Они работают на тестовых данных, и каждая цифра в них измеряется, пока вы ими пользуетесь.", "title": "Четыре демо, которые работают прямо в браузере.", "ctaLabel": "Открыть демо", "cardLabel": "Демо", "sectionLabel": "Живые демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'work_index' and b.anchor_id = 'demos' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Где я работал.", "linkLabel": "Весь опыт", "sectionLabel": "Опыт"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'experience' and b.anchor_id = 'career' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Эксперименты, на которых я учусь.", "linkLabel": "Открыть Lab", "description": "Симуляции, 3D и игры, которые работают в браузере. Они живут в отдельном приложении, поэтому их код не загружается, пока вы не откроете одно из них. Lab — на английском.", "sectionLabel": "Lab"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'lab_teaser' and b.anchor_id = 'lab' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"body": "Напишите пару строк о команде и задаче. Быстрее всего я отвечаю на почту. Работаю из Еревана (UTC+4), удалённо, и мои часы пересекаются с EU и US.", "label": "Контакты", "title": "Ищете senior fullstack-инженера?", "cvLabel": "Скачать CV (PDF, на английском)", "emailLabel": "Написать мне", "availability": "Открыт к ролям senior fullstack"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'home' and b.type = 'contact_cta' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"body": "Напишите пару строк о команде и задаче. Быстрее всего я отвечаю на почту. Работаю из Еревана (UTC+4), удалённо, и мои часы пересекаются с EU и US.", "label": "Контакты", "title": "Ищете senior fullstack-инженера?", "cvLabel": "Скачать CV (PDF, на английском)", "emailLabel": "Написать мне", "availability": "Открыт к ролям senior fullstack"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'contact' and b.type = 'contact_cta' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"cvLabel": "CV (PDF, на английском)", "tagline": "Senior Fullstack Engineer. Ереван, работаю удалённо.", "colophon": "React 19, Vite и Tailwind 4, пререндеринг. Контент приходит из CMS, которую я написал на Next.js и PostgreSQL.", "linksLabel": "Страницы", "reachLabel": "Связаться"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'site' and b.type = 'site_footer' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"hire": {"burst": "  Или откройте /ru/contact", "openTo": "  Открыт к: ролям senior fullstack в удалённых продуктовых компаниях EU/US", "message": "  Спасибо. Быстрее всего я отвечаю на почту: noroavetisyan@gmail.com", "niceTry": "Доступ запрещён. Попробуйте 'sudo hire'.", "location": "  Где: Ереван, Армения (UTC+4), удалённо"}, "title": "Терминал", "whoami": {"hint": "  Попробуйте: cat about.txt, ls, sudo hire", "welcome": "  Всё, что здесь есть, есть и на страницах.", "exploring": "  Вы читаете сайт Норайра Аветисяна."}, "welcome": [{"text": "Терминал norav.dev. Наберите 'help', чтобы увидеть команды."}], "placeholder": "введите команду", "sectionLabel": "Терминал", "commandNotFound": "команда не найдена: {{cmd}}. Наберите 'help', чтобы увидеть команды."}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'site' and b.type = 'terminal_footer' and b.anchor_id = 'terminal' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Продукты, которые я сделал от начала до конца.", "ctaLabel": "Читать кейс", "cardLabel": "Кейс", "sectionLabel": "Работы"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work' and b.type = 'work_index' and b.anchor_id = 'case-studies' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"intro": "Это демо, а не клиентские проекты. Они работают на тестовых данных, и каждая цифра в них измеряется, пока вы ими пользуетесь.", "title": "Четыре демо, которые работают прямо в браузере.", "ctaLabel": "Открыть демо", "cardLabel": "Демо", "sectionLabel": "Живые демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work' and b.type = 'work_index' and b.anchor_id = 'demos' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Заметки о том,", "titleAccent": "как делается софт", "headLabel": "Заметки", "readLabel": "Читать"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'writing' and b.type = 'kit_writing' and b.anchor_id = 'writing' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"bio": {"lead": [{"text": "Я делаю интерфейсы, которыми пользуется много людей, и системы, на которых они работают."}], "paragraphs": [{"text": "Я пишу на JavaScript и TypeScript с 2018 года. В MTS Web Services я построил дизайн-систему из 200+ компонентов, которой пользовались 15+ команд в экосистеме с 10M+ MAU. В Vizogen я снизил LCP мультитенантного AI SaaS-модуля с 4,1 до 1,3 секунды и спроектировал его схемы, row-level security и REST-контракты."}, {"text": "В 2025 году я основал Proof App и сделал его в одиночку: Telegram Mini App, бэкенд на Postgres из 40+ таблиц с row-level security, 16 Edge Functions и очереди задач за ними. Продукт дошёл до закрытой беты. Сейчас я делаю два веб-приложения в Fendr, начиная с монорепозитория."}, {"text": "Я ищу роль senior fullstack в удалённой продуктовой компании из EU или US, где интерфейс и система под ним — одна работа."}]}, "facts": [{"label": "Где", "value": "Ереван, Армения (UTC+4)"}, {"label": "Опыт", "value": "8+ лет"}, {"label": "Языки", "value": "армянский, русский, английский"}, {"label": "Образование", "value": "Бакалавр, Computer Science"}], "cvLabel": "Скачать CV (на английском)", "socials": [{}, {}, {}, {"label": "Почта"}], "statusLabel": "Открыт к предложениям", "sectionLabel": "Обо мне"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'about' and b.type = 'about' and b.anchor_id = 'about' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "С 2018 года, роль за ролью.", "sectionLabel": "Опыт"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'about' and b.type = 'experience' and b.anchor_id = 'experience' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "С чем я работаю.", "sectionLabel": "Стек"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'about' and b.type = 'stack' and b.anchor_id = 'stack' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"items": [{"q": "Какую роль вы ищете?", "a": "Senior fullstack в удалённой продуктовой компании из EU или US. Больше всего пользы я приношу там, где встречаются интерфейс и система под ним: дизайн-система, бюджет производительности, API и схема, от которых зависит экран."}, {"q": "Где вы и когда работаете?", "a": "Ереван, Армения, UTC+4. Работаю удалённо, и мои часы пересекаются с командами в EU и US."}, {"q": "Сколько бэкенда вы делаете?", "a": "Достаточно, чтобы за него отвечать. В Proof App я спроектировал бэкенд на Postgres: 40+ таблиц с row-level security, 70+ миграций, 16 Edge Functions и 3 очереди задач на pgmq. В Vizogen я проектировал схемы, row-level security и REST-контракты. CMS этого сайта — Next.js на чистом PostgreSQL."}, {"q": "Как вы используете AI?", "a": "В продуктах: в Proof App один проход Gemini 2.5 Flash оценивает повторения, технику и liveness. В Vizogen я внедрил в команде AI-воркфлоу с Cursor и собственными MCP-серверами. В своей работе я использую Claude Code и Cursor и проверяю всё, что они пишут, прежде чем это уйдёт в прод."}, {"q": "Демо — это клиентские проекты?", "a": "Нет. NexusRoute, OmniGrid, FilterGraph и MerchForge — демо, которые я сделал, чтобы показать конкретные техники. Они работают на тестовых данных, и каждая цифра в них измеряется в вашем браузере."}], "title": "О чём нанимающий менеджер спрашивает первым.", "headLabel": "Вопросы"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'about' and b.type = 'kit_faq' and b.anchor_id = 'questions' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"description": "Фасетный поиск по тестовому каталогу. Фильтры зависят друг от друга, а адресная строка хранит их, так что любой вид — это ссылка, которую можно отправить.", "sectionLabel": "Живое демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/filtergraph' and b.type = 'ecommerce' and b.anchor_id = 'ecommerce' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Как это устроено", "decisions": [{"title": "Адрес — это состояние.", "body": "Каждый фильтр пишется в query string и читается из неё при загрузке, поэтому и обновление страницы, и присланная ссылка открывают тот же вид."}, {"title": "Фасеты знают свои зависимости.", "body": "Выбор категории сужает то, что предлагают остальные фильтры."}, {"title": "Оформление заказа — макет.", "body": "Окно товара проводит через заказ в три шага с тестовыми полями. Ничего не списывается и не отправляется."}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/filtergraph' and b.type = 'ecommerce_detail' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"description": "Конфигуратор мерча. Каждый элемент управления пишет в одну конфигурацию, а превью, цена и JSON на выходе читаются из неё.", "sectionLabel": "Живое демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/merchforge' and b.type = 'merch' and b.anchor_id = 'merch' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Как это устроено", "decisions": [{"title": "Один источник правды.", "body": "Товар, цвет, размер, текст и количество живут в одном объекте. Больше никто не хранит копию."}, {"title": "Вычисляется, а не хранится.", "body": "Цена и вывод вычисляются из этого объекта при каждом изменении, поэтому не могут разойтись с превью."}, {"title": "Вывод печатает себя сам.", "body": "Панель JSON анимирует новый текст, чтобы было видно, что сделало каждое изменение."}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/merchforge' and b.type = 'merch_detail' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"description": "Логистическая карта на Leaflet: смоделированные отправления и маршруты между 12 городами-хабами, нарисованные из GeoJSON. Стресс-тест добавляет 40 маркеров, по десять за кадр анимации.", "sectionLabel": "Живое демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/nexusroute' and b.type = 'logistics' and b.anchor_id = 'logistics' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Как это устроено", "decisions": [{"title": "Маркеры приходят пачками.", "body": "Стресс-тест добавляет по десять маркеров за кадр анимации, поэтому карта отрисовывается между пачками, а не замирает до последней."}, {"title": "Карта грузится, когда нужна.", "body": "Leaflet — отдельный чанк, который загружается при открытии этой страницы, так что другие страницы за него не платят."}, {"title": "Данные — это GeoJSON.", "body": "Хабы, маркеры и маршруты — обычные feature collection, в том формате, в каком их прислал бы настоящий трекинг."}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/nexusroute' and b.type = 'logistics_detail' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"description": "Таблица данных на 100 тестовых отправлений. TanStack Table рендерит её, не владея разметкой, TanStack Query кэширует, а Zod проверяет каждый ответ.", "sectionLabel": "Живое демо"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/omnigrid' and b.type = 'omnigrid' and b.anchor_id = 'omnigrid' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"title": "Как это устроено", "decisions": [{"title": "Headless-таблица.", "body": "Сортировка и фильтрация — на TanStack Table, а разметка моя, поэтому таблица выглядит как остальная страница."}, {"title": "Сначала из кэша, потом свежее.", "body": "TanStack Query сразу отдаёт строки, которые у него есть, и через 30 секунд перезапрашивает их в фоне. Панель рядом с таблицей показывает состояние кэша."}, {"title": "Проверка на границе.", "body": "Каждый ответ разбирается Zod до того, как его увидит таблица, поэтому неверная форма данных ломается в одном месте."}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'demos/omnigrid' and b.type = 'omnigrid_detail' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"description": "Фитнес-приложение в Telegram, которое я сделал единственным инженером и довёл до закрытой беты. Один проход Gemini 2.5 Flash оценивает повторения, технику и liveness. Под ним: 40+ таблиц Postgres с row-level security, 70+ миграций, 16 Edge Functions и 3 очереди задач на pgmq.", "sectionLabel": "Кейс"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work/proof' and b.type = 'proof' and b.anchor_id = 'proof' and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"retro": "Я бы начал с тестов базы данных. Самые важные правила — очки, энергия и платежи — написаны на SQL, и проверяли их только люди, которые пользовались приложением. Я бы сразу сделал очередь и воркер на событиях, а не встречал таймаут и квоту по одному. И я бы держался основного цикла, пока у него не появились настоящие пользователи: сезонные события и A/B-тест пейволла появились раньше.", "context": "Proof App — фитнес-игра внутри Telegram. Вы снимаете подход приседаний или отжиманий, модель его оценивает, и вы получаете очки, серию и уровень. Я сделал его в одиночку, с ноября 2025 по июнь 2026: Mini App, бэкенд на Postgres, 16 Edge Functions и оплату в Telegram Stars. Он дошёл до закрытой беты и дальше не пошёл. Автотестов в нём нет.", "metrics": [{"label": "таблиц Postgres с row-level security"}, {"label": "SQL-миграций"}, {"label": "Edge Functions"}, {"label": "очереди задач на pgmq"}], "outcome": "В закрытой бете цикл работал целиком: снять подход, получить вердикт, заработать очки и купить Premium за Telegram Stars. Каждое видео удаляется сразу после оценки. Потом, в июне 2026, закончился бесплатный тариф. Два cron-задания опрашивали воркеры каждые 10 секунд, около 518 000 вызовов в месяц, и Supabase начал отклонять все функции, включая вход. Теперь триггер, который ставит задачу в очередь, вызывает воркер напрямую, а опрос остался страховкой раз в пять минут.", "problem": "В игру есть смысл играть, только если проверка честная. Её делает один вызов Gemini 2.5 Flash. В начале он просит случайный жест, чтобы клип был живым, а не повтором записи, а потом считает только повторения с допустимой техникой. Этот вызов мог идти до 90 секунд. Он запускается из webview в мобильной сети, и каждое правило про очки должно держаться, когда телефону нельзя доверять.", "decisions": [{"title": "Оценивать видео в очереди, а не в запросе", "body": "Сначала запрос ждал Gemini до 90 секунд, и Supabase обрывал его с HTTP 546. Теперь телефон вставляет строку в статусе ожидания. Триггер ставит задачу в очередь pgmq, воркер вызывает Gemini, а вердикт возвращается через Realtime, с опросом на случай обрыва. Цена — очередь, воркер и повторы, которые надо обслуживать. Упавшая задача теперь помечает попытку как неудачную с причиной, потому что тихий повтор выглядел как бесконечный спиннер."}, {"title": "Правила — в Postgres, а не в приложении", "body": "Очки считаются в воркере, никогда на телефоне. Энергия, серии, условия рефералов и продление подписок — это триггеры и функции, и в 41 из 42 таблиц включён row-level security. Телефон не может начислить себе очки или назначить себе цену. Цена решения: эта логика лежит в 73 SQL-миграциях без тестов. Когда поменялись права на платформе, триггер, работавший от имени вызывающего, сломал каждую загрузку попытки."}, {"title": "Сжимать на телефоне, до загрузки", "body": "Телефоны снимают большие файлы, а модели нужно гораздо меньше. FFmpeg.wasm переводит каждый клип в 480p, один кадр в секунду, без звука, с целью уложиться в 1 МБ. Он работает в один поток: потокам нужна cross-origin isolation, от которой я отказался, чтобы приложение работало внутри Telegram. Поэтому сжатие медленнее, а Gemini оценивает один кадр в секунду. Если сжатие не удалось, загружается оригинал."}]}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work/proof' and b.type = 'case_study' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"retro": "Я бы отделил движок от API, прежде чем добавлять что-то ещё. Сейчас поток цен, движок, сокеты и REST API делят один процесс Node и один файл SQLite. Так его было просто строить и тестировать. И это первое, что придётся вынести, если однажды понадобится вторая машина.", "context": "Nova Prism — торговая платформа в одном pnpm-монорепозитории. Лендинг показывает живые цены. В клиентском портале люди следят за рынками, открывают позиции с плечом, ставят алерты и пишут в поддержку. В панели хоста оператор управляет клиентами, балансами и открытыми позициями. Под всеми тремя — один API на Node 24: REST, WebSocket, торговый движок и потоки цен.", "figures": [{"alt": "Лендинг Nova Prism: заголовок «Five markets. One account.» рядом с панелью из пяти цен, над бегущей строкой котировок.", "caption": "Лендинг. Локальный запуск со смоделированными ценами."}, {"alt": "Торговый экран клиентского портала: свечной график BTC/USD, показатели маржи счёта сверху и форма ордера с плечом 10x и маржой, которая для него нужна.", "caption": "Торговый экран на тестовом счёте с заполненными данными."}, {"alt": "Портфель за десять секунд: эквити, плавающий P/L, уровень маржи и P/L двух открытых позиций меняются с каждым новым тиком цены.", "caption": "Десять секунд тиков. Эквити, P/L и уровень маржи меняются с каждым."}], "metrics": [{"label": "приложения в одном монорепозитории"}, {"label": "REST-операций, каждая вызвана в тестах"}, {"label": "типизированных событий Socket.IO"}, {"label": "тестовых файлов"}], "outcome": "Четыре приложения запускаются одной командой на локальной базе с тестовыми данными, а поставляются как два Docker-образа за Caddy. Тесты API поднимают настоящее приложение Fastify на базе в памяти и проигрывают записанные данные Binance. Playwright прогоняет портал и лендинг на трёх ширинах, в светлой и тёмной теме, с axe, и падает на ошибке в консоли или на горизонтальной прокрутке.", "problem": "Торговый экран хорош ровно настолько, насколько верны его числа. Цена, P/L, уровень маржи и стоп-аут должны совпадать в движке, портале и панели хоста, пока цены меняются каждую секунду. А четыре приложения на одном API быстро расходятся: переименованное поле где-то становится пустой колонкой.", "decisions": [{"title": "Сначала контракт, и тест следит за ним", "body": "Один файл OpenAPI описывает все 70 REST-операций, а один типизированный файл — все 25 событий Socket.IO. API регистрирует маршруты по контракту и отказывается регистрировать тот, которого в нём нет. Вне продакшена он сверяет с ним каждый ответ. Тест падает, если хоть одна операция не зарегистрирована или ни разу не была успешно вызвана. Цена: каждый эндпоинт начинается с YAML, а в продакшене проверки ответов нет."}, {"title": "Одна копия торговой математики, в десятичных числах", "body": "Расчёты маржи, P/L и ликвидации живут в одном пакете. Движок рассчитывает по нему сделки, а клиентский портал рисует числа тем же кодом. Деньги — десятичная строка от базы до экрана, никогда не float. Цена: decimal.js в бандле портала, и изменение математики меняет все приложения сразу."}, {"title": "Рассчитывать каждый тик в одном процессе", "body": "Открытые позиции хранятся в памяти. Каждый тик цены проверяет стоп-лосс, тейк-профит и маржу по позициям на этом инструменте. Ниже уровня стоп-аута движок закрывает самую убыточную позицию и проверяет снова. SQLite через better-sqlite3 синхронна, поэтому расчёт не может вклиниться в ордер. Цена: один процесс API и один файл базы. Масштабирование начинается с выноса движка."}], "description": "Торговая платформа из четырёх приложений: лендинг с живыми ценами, клиентский портал для торговли с плечом, панель хоста и API под ними. Fastify и Socket.IO, торговый движок, контракты, сверенные с OpenAPI, и 58 тестовых файлов.", "sectionLabel": "Кейс"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work/nova-prism' and b.type = 'case_study' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into block_translations (block_id, locale, content, status)
  select b.id, 'ru', $ru${"retro": "Стоило ли оно того? Как инструмент для контента — нет: готовая CMS обошлась бы гораздо дешевле для сайта, который меняется раз в месяц. Как доказательство того, как я работаю, — да: на собеседовании я могу открыть любой слой, от миграции до первой отрисовки. Я бы с первого дня встроил пересборку сайта в скрипт релиза и публиковал бы рано. Сентябрьская переделка слила 21 PR, и ни строчки её текстов не выходило в прод шесть недель.", "context": "norav.dev — моё портфолио, и CMS за ним — тоже часть портфолио. Сайт — Vite и React 19, с пререндерингом при сборке. CMS — Next.js на чистом PostgreSQL, без ORM. Оба используют один пакет со схемами блоков. Я хотел, чтобы сайт показывал, как я работаю, а не просто перечислял это, и CMS, которую можно открыть на собеседовании, это делает. Я сделал и то и другое и поддерживаю их сам.", "figures": [{"alt": "Редактор CMS открыт на этом кейсе. Над формой «Validation failed» называет одно поле, translations.en.decisions.3.body, как слишком короткое.", "caption": "CMS, запущенная локально, отказывается сохранять эту страницу: решение без обоснования и поле, в котором оно стоит."}], "metrics": [{"label": "SQL-миграций, только дописываются"}, {"label": "API-маршрутов в CMS"}, {"label": "автотестов: сайт, CMS и схема"}, {"label": "LCP на мобильном, главная", "value": "1,3 с"}], "outcome": "На мобильном пресете главная получает 100 во всех четырёх категориях Lighthouse, LCP — 1,3 секунды. У самостоятельного владения есть цена, и она реальна. В начале ноября 2026 продакшен отставал от main на 14 миграций, а тексты сентябрьской переделки так и не вышли. Лимит Vercel на запрос в 4,5 МБ незаметно сломал загрузку больших файлов. Теперь каждый релиз идёт по одной отрепетированной последовательности: бэкап, репетиция на копии, пробный прогон, затем изменение.", "problem": "Портфолио должно быть быстрым и никогда не ломаться. CMS добавляет базу данных, админку и деплой, и каждое из них может упасть. Сайт должен отрисовываться, не дожидаясь CMS. А публикация не должна суметь выпустить страницу, которая отрисуется сломанной.", "decisions": [{"title": "Запекать контент в сборку, потом сверять", "body": "Каждая сборка запекает опубликованный снапшот в бандл, и каждый маршрут пререндерится в HTML. Первая отрисовка не делает ни одного запроса к CMS, и падение CMS не может сломать деплой. Когда страница простаивает, она спрашивает у CMS контрольную сумму и подменяет контент, только если он новее. Цена: две копии контента, а публикация попадает в первую отрисовку только после пересборки."}, {"title": "Один реестр блоков для админки, публикации и сайта", "body": "Каждый тип блока — схема Zod в общем пакете. Админка строит из неё формы, публикация проверяет по ней каждый блок, а сайт берёт из неё типы. Страницу, которая отрисуется сломанной, опубликовать нельзя. Цена: валидация проверяет форму, а не правду, так что ложное утверждение пройдёт. А удаление типа блока занимает два релиза: сначала убрать его строки, потом его код."}, {"title": "Чистый SQL и миграции только вперёд, проверенные на встроенном Postgres", "body": "Здесь 35+ пронумерованных SQL-миграций, и вышедшую в прод никто не правит. Тесты схемы применяют их все к PGlite — Postgres, скомпилированному в WebAssembly, — и локальная разработка идёт на нём без сервера базы данных. Каждая публикация — неизменяемая строка, поэтому любую версию можно прочитать обратно. Цена: никакая ORM не напишет миграцию за меня, а изменения контента — это SQL, написанный руками."}], "links": [{"label": "Заметка: почему этот сайт запекает контент (англ.)"}], "description": "Этот сайт и CMS, которую я написал, чтобы им управлять. С одной стороны Next.js и чистый PostgreSQL, с другой — Vite и React 19, а между ними снапшот, который запекается в каждую сборку и сверяется после загрузки страницы.", "sectionLabel": "Кейс"}$ru$::jsonb, 'ready'
    from blocks b join pages p on p.id = b.page_id
   where p.slug = 'work/norav' and b.type = 'case_study' and b.anchor_id is null and b.is_visible and b.deleted_at is null
  on conflict (block_id, locale) do update set content = excluded.content, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Тепло и воздушные потоки города, смоделированные в браузере, а сам город генерируется в Web Worker."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'thermal' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Глобус, нарисованный по данным береговых линий, с дугами перелётов между хабами и подписями поверх."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'globe' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Дашборд инфраструктуры: 3D-сеть узлов, вид сверху и синтетическая телеметрия с тревогами."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'axiom' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Камера на верстаке: фокусное расстояние, диафрагма и фокус управляют моделью тонкой линзы и живой глубиной резкости."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'camera' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Облако GPU-частиц, которое меняет форму под звук, анализируемый на лету через Web Audio."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'avatar' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Надутые 3D-буквы, которые реагируют на курсор, поверх глитч-поля, для главной страницы вымышленной студии."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'tactile-glitch' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Интерфейсный этюд рабочего пространства для проверки договоров, с живым потоком hex-данных и раскладкой, которая упаковывает себя сама."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'legal' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Головоломка со сдвигающимися числами на 3D-доске, со звуком и управлением с клавиатуры или свайпами."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = '2048' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"line": "Аркада: проведите тележку с бомбой через сгенерированную арену и расчистите её, пока не догорел фитиль."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'lab' and e.slug = 'bomber' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Ереван", "period": "сен 2026 — сейчас", "company": "Fendr (через TIRSoft LLC)", "description": "Два веб-приложения в монорепозитории на Turborepo, настроенном с нуля.", "achievements": [{"text": "Дизайн-система из 35 компонентов и 24 паттернов"}, {"text": "Типизированные API-клиенты, сгенерированные из OpenAPI через Orval"}, {"text": "47 тестовых файлов"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'fendr' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Удалённо", "period": "ноя 2025 — июн 2026", "description": "Фитнес-приложение в Telegram, которое я сделал единственным инженером и довёл до закрытой беты.", "achievements": [{"text": "40+ таблиц Postgres с row-level security, 70+ миграций, 16 Edge Functions и 3 очереди задач на pgmq"}, {"text": "Один проход Gemini 2.5 Flash оценивает повторения, технику и liveness"}, {"text": "Экономика опыта на 20 уровней, оплата в Telegram Stars и подключение кошелька TON"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'proof-app' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Контракт, удалённо", "period": "сен 2025 — фев 2026", "description": "Мультитенантный AI SaaS-модуль для 500+ корпоративных пользователей.", "achievements": [{"text": "Спроектировал схемы, row-level security и REST-контракты"}, {"text": "LCP с 4,1 до 1,3 секунды"}, {"text": "Дефектов интеграции на 80% меньше"}, {"text": "Покрытие юнит-тестами с 22% до 78% за три месяца"}, {"text": "Внедрил в команде AI-воркфлоу с Cursor и собственными MCP-серверами"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'vizogen' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Удалённо", "period": "фев 2024 — июн 2025", "description": "Дизайн-система и платформа микрофронтендов в экосистеме с 10M+ MAU.", "achievements": [{"text": "200+ компонентов, ими пользовались 15+ команд"}, {"text": "Time-to-market на 25% короче"}, {"text": "На 3–5 блокеров релиза меньше за спринт в 8 вертикалях микрофронтендов"}, {"text": "Багов визуальной регрессии на 60% меньше на 180+ компонентах"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'mts-web-services' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Контракт, удалённо", "period": "сен 2023 — янв 2024", "description": "Высоконагруженный iGaming-портал на 50K+ одновременных сессий без единого рассинхрона состояния.", "achievements": [{"text": "Маршрутизация WebSocket в BFF на Node.js"}, {"text": "4 платёжных и KYC-провайдера за одним типизированным API-слоем с ключами идемпотентности"}, {"text": "Размер бандла на 62% меньше"}, {"text": "Медианное время до причины инцидента — с 2 часов до 25 минут"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'appfox' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Ереван", "period": "май 2020 — сен 2023", "description": "Фронтенд-лид в 8+ SaaS-продуктах.", "achievements": [{"text": "Задержка API на 40% меньше за счёт батчинга в Apollo GraphQL"}, {"text": "LCP на 68% меньше, с 3,5 до 1,1 секунды, в 3 флагманских продуктах"}, {"text": "Старт нового проекта — с двух недель до трёх дней"}, {"text": "Менторил 5 разработчиков, 2 стали senior"}]}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'tirsoft-lead' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"type": "Ереван", "period": "авг 2018 — май 2020", "description": "React-интерфейсы для клиентских продуктов."}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'experience' and e.slug = 'tirsoft-frontend' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"label": "Работы"}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'navigation' and e.slug = 'overview' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"label": "Обо мне"}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'navigation' and e.slug = 'about' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"label": "Контакты"}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'navigation' and e.slug = 'contact' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  insert into entry_translations (entry_id, locale, data, status)
  select e.id, 'ru', $ru${"label": "Заметки"}$ru$::jsonb, 'ready'
    from entries e
   where e.collection = 'navigation' and e.slug = 'writing' and e.deleted_at is null
  on conflict (entry_id, locale) do update set data = excluded.data, status = 'ready';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Обо мне — Норайр Аветисян", "description": "Senior Fullstack Engineer из Еревана, пишу на JavaScript и TypeScript с 2018 года. Опыт, стек и вопросы, которые задаёт нанимающий менеджер."}$ru$::jsonb) where slug = 'about';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Контакты — Норайр Аветисян", "description": "Почта, LinkedIn, GitHub, Telegram и CV. Открыт к ролям senior fullstack в удалённых продуктовых компаниях EU/US."}$ru$::jsonb) where slug = 'contact';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "FilterGraph — демо фасетного поиска", "description": "Демо: фасетный поиск, который хранит фильтры в адресе, так что любой вид — это ссылка, которую можно отправить."}$ru$::jsonb) where slug = 'demos/filtergraph';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "MerchForge — демо конфигуратора мерча", "description": "Демо: конфигуратор мерча, где превью, цена и JSON читаются из одной конфигурации."}$ru$::jsonb) where slug = 'demos/merchforge';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "NexusRoute — демо логистической карты", "description": "Демо: карта на Leaflet со смоделированными отправлениями между 12 городами-хабами и стресс-тестом, который можно запустить в браузере."}$ru$::jsonb) where slug = 'demos/nexusroute';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "OmniGrid — демо таблицы данных", "description": "Демо: 100 тестовых отправлений в headless-таблице TanStack Table, с кэшем TanStack Query и проверкой Zod."}$ru$::jsonb) where slug = 'demos/omnigrid';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Норайр Аветисян — Senior Fullstack Engineer", "description": "Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js. 8+ лет делаю масштабные интерфейсы и системы под ними. Живу в Ереване, работаю удалённо."}$ru$::jsonb) where slug = 'home';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Работы — Норайр Аветисян", "description": "Кейсы продуктов, которые я сделал от начала до конца, и четыре живых демо, которые работают в браузере."}$ru$::jsonb) where slug = 'work';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "norav.dev — сайт и CMS за ним", "description": "Как устроен этот сайт: CMS на Next.js и чистом PostgreSQL, снапшот, запечённый в каждую сборку, и чего стоит поддерживать это одному."}$ru$::jsonb) where slug = 'work/norav';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Nova Prism — торговая платформа из четырёх приложений", "description": "API на Fastify и Socket.IO, построенный от контракта, торговый движок со стоп-аутом и ликвидацией и три фронтенда в одном монорепозитории, с 58 тестовыми файлами."}$ru$::jsonb) where slug = 'work/nova-prism';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Proof App — фитнес-приложение в Telegram, которое я сделал один", "description": "Telegram Mini App, где один вызов Gemini 2.5 Flash считает повторения и проверяет технику и liveness. Сделан в одиночку и доведён до закрытой беты."}$ru$::jsonb) where slug = 'work/proof';

  update pages set seo = jsonb_set(coalesce(seo, '{}'::jsonb), '{ru}', $ru${"title": "Заметки — Норайр Аветисян", "description": "Заметки о решениях за софтом, который я выпустил. Первая — о том, как этот сайт публикует контент. Пока на английском."}$ru$::jsonb) where slug = 'writing';
end
$migration$;

drop table pg_temp.before;
