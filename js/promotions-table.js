(() => {
  const status = document.getElementById('active-promotions-status');
  const list = document.getElementById('active-promotions-list');
  const config = window.JHUNAY_PROMOTIONS_CONFIG;

  function showStatus(message, type = 'info') {
    status.textContent = message;
    status.classList.toggle('text-red-300', type === 'error');
    status.classList.toggle('text-gray-400', type !== 'error');
  }

  function formatDiscount(promotion) {
    const value = Number(promotion.discount_value);
    if (promotion.discount_type === 'percentage') {
      return `${new Intl.NumberFormat('es-EC', { maximumFractionDigits: 2 }).format(value)}% de descuento`;
    }
    return `${new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(value)} de descuento`;
  }

  function isCurrent(promotion, now) {
    const startsAt = promotion.start_date ? Date.parse(promotion.start_date) : null;
    const endsAt = promotion.end_date ? Date.parse(promotion.end_date) : null;
    return (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now))
      && (endsAt === null || (Number.isFinite(endsAt) && endsAt >= now));
  }

  function createPromotionCard(promotion) {
    const card = document.createElement('article');
    card.className = 'rounded-2xl border border-grillBorder bg-grillCard p-5 shadow-lg';

    const discount = document.createElement('p');
    discount.className = 'mb-2 text-sm font-bold uppercase tracking-wide text-grillGold';
    discount.textContent = formatDiscount(promotion);

    const title = document.createElement('h3');
    title.className = 'font-heading text-xl font-bold text-white';
    title.textContent = promotion.name;

    card.append(discount, title);
    if (promotion.description) {
      const description = document.createElement('p');
      description.className = 'mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-300';
      description.textContent = promotion.description;
      card.append(description);
    }

    if (promotion.end_date) {
      const endDate = new Date(promotion.end_date);
      if (Number.isFinite(endDate.getTime())) {
        const validity = document.createElement('p');
        validity.className = 'mt-4 text-xs text-gray-400';
        validity.textContent = `Válida hasta ${new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(endDate)}`;
        card.append(validity);
      }
    }

    return card;
  }

  async function loadPromotions() {
    if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
      showStatus('No se configuró la conexión con Supabase.', 'error');
      return;
    }

    const endpoint = new URL('/rest/v1/promotions', config.supabaseUrl);
    endpoint.search = new URLSearchParams({
      select: 'id,name,description,discount_type,discount_value,start_date,end_date',
      is_active: 'eq.true',
      order: 'created_at.desc',
      limit: '100'
    });

    try {
      const response = await fetch(endpoint, {
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${config.supabaseAnonKey}`
        }
      });
      if (!response.ok) {
        const details = await response.text();
        const error = new Error(`Supabase respondió con el estado ${response.status}${details ? `: ${details}` : '.'}`);
        error.status = response.status;
        throw error;
      }

      const promotions = await response.json();
      if (!Array.isArray(promotions)) {
        throw new Error('La respuesta de Supabase no tiene el formato esperado.');
      }

      const currentPromotions = promotions.filter(promotion => isCurrent(promotion, Date.now()));
      if (currentPromotions.length === 0) {
        showStatus('Por el momento no hay promociones vigentes.');
        return;
      }

      list.replaceChildren(...currentPromotions.map(createPromotionCard));
      showStatus(`${currentPromotions.length} promoción${currentPromotions.length === 1 ? '' : 'es'} vigente${currentPromotions.length === 1 ? '' : 's'}.`);
    } catch (error) {
      console.error('No se pudieron cargar las promociones desde Supabase:', error);
      const message = error.status === 401 || error.status === 403
        ? 'Supabase rechazó la consulta. Revisa la clave anon y los permisos SELECT/RLS de public.promotions.'
        : 'No se pudieron cargar las promociones. Verifica la conexión con Supabase.';
      showStatus(message, 'error');
    }
  }

  loadPromotions();
})();
