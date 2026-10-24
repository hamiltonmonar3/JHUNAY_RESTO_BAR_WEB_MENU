insert into public.promotion_schedules (
  code,
  title,
  message,
  weekday,
  send_time,
  timezone,
  template_name,
  template_language,
  is_active,
  image_filename
)
values
  (
    'sunday-menestras',
    'Domingo de Menestras',
    'Este domingo disfruta nuestras menestras en Jhunay Resto Bar.',
    0,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/domingo_menestras.png'
  ),
  (
    'sunday-snacks',
    'Domingo de Snacks',
    'Este domingo disfruta nuestros snacks en Jhunay Resto Bar.',
    0,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/domingo_snacks.png'
  ),
  (
    'monday-burgers',
    'Lunes de Hamburguesas',
    'Este lunes disfruta nuestras hamburguesas en Jhunay Resto Bar.',
    1,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/lunes_hamburguesas.png'
  ),
  (
    'tuesday-wings-2-for-1',
    'Martes de Alitas 2x1',
    'Este martes disfruta nuestra promoción 2x1 en alitas. Te esperamos en Jhunay Resto Bar.',
    2,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/martes_alitas.png'
  ),
  (
    'wednesday-ribs',
    'Miércoles de Costilla',
    'Este miércoles disfruta nuestras costillas en Jhunay Resto Bar.',
    3,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/miercoles_costilla.png'
  ),
  (
    'friday-cocktails',
    'Viernes de Cócteles',
    'Este viernes disfruta nuestros cócteles en Jhunay Resto Bar.',
    5,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/viernes_cocteles.png'
  ),
  (
    'saturday-menestras-20-off',
    'Sábado de Menestras',
    'Este sábado disfruta 20% de descuento en menestras. Te esperamos en Jhunay Resto Bar.',
    6,
    '10:00',
    'America/Guayaquil',
    'jhunay_weekly_promo_es',
    'es_EC',
    true,
    'promotions/sabado_menestras.png'
  )
on conflict (code) do update
set title = excluded.title,
    message = excluded.message,
    weekday = excluded.weekday,
    send_time = excluded.send_time,
    timezone = excluded.timezone,
    template_name = excluded.template_name,
    template_language = excluded.template_language,
    image_filename = excluded.image_filename;
