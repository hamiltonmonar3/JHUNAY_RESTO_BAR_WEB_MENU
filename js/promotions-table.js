(() => {
  const status = document.getElementById('active-promotions-status');
  const list = document.getElementById('active-promotions-list');
  const config = window.JHUNAY_PROMOTIONS_CONFIG;
  const sauceOptions = window.JHUNAY_SAUCE_OPTIONS;
  const weekdayFormatter = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'America/Guayaquil'
  });
  const weekdayNumbers = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function showStatus(message, type = 'info') {
    status.textContent = message;
    status.classList.toggle('text-red-300', type === 'error');
    status.classList.toggle('text-gray-400', type !== 'error');
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(value);
  }

  function getProduct(promotion) {
    return Array.isArray(promotion.product) ? promotion.product[0] : promotion.product;
  }

  function getPromotionPrice(promotion, product) {
    const basePrice = product?.price === null || product?.price === undefined
      ? Number.NaN
      : Number(product.price);
    if (promotion.price !== null && promotion.price !== undefined && promotion.price !== '') {
      const explicitPrice = Number(promotion.price);
      return Number.isFinite(explicitPrice) && explicitPrice >= 0
        ? { price: explicitPrice, basePrice: Number.isFinite(basePrice) ? basePrice : null }
        : null;
    }

    if (!Number.isFinite(basePrice) || basePrice < 0) return null;
    const discount = Number(promotion.discount_value);
    if (!Number.isFinite(discount) || discount <= 0) return null;
    const price = promotion.discount_type === 'percentage'
      ? basePrice * (1 - discount / 100)
      : basePrice - discount;
    return { price: Math.max(0, price), basePrice };
  }

  function isCurrent(promotion, now) {
    const today = weekdayNumbers[weekdayFormatter.format(new Date(now))];
    const promoDays = Array.isArray(promotion.promo_days)
      ? promotion.promo_days.filter(day => Number.isInteger(day) && day >= 0 && day <= 6)
      : [];
    if (!promoDays.includes(today)) return false;

    const startsAt = promotion.start_date ? Date.parse(promotion.start_date) : null;
    const endsAt = promotion.end_date ? Date.parse(promotion.end_date) : null;
    return (startsAt === null || (Number.isFinite(startsAt) && startsAt <= now))
      && (endsAt === null || (Number.isFinite(endsAt) && endsAt >= now));
  }

  function createPromotionCard(promotion) {
    const product = getProduct(promotion);
    const pricing = getPromotionPrice(promotion, product);
    const titleText = String(promotion.name || '');
    const descriptionText = String(promotion.description || '');
    const sauceProductName = `${titleText} ${descriptionText} ${product?.name || ''}`;
    const isWingPromotion = /alitas/i.test(sauceProductName);
    const requiresSauce = /(?:alitas?|costillas?)/i.test(sauceProductName);
    const isWednesdayRibsPromotion = promotion.promo_days?.includes(3)
      && /costill/i.test(`${titleText} ${descriptionText} ${product?.name || ''}`);
    const fallbackImage = isWednesdayRibsPromotion
      ? 'images/promotions/miercoles_costilla.png'
      : isWingPromotion
        ? 'images/alitas-x9.png'
        : 'images/banner.png';
    const promotionImageUrl = typeof promotion.image_url === 'string'
      ? promotion.image_url.trim()
      : '';
    const image = promotionImageUrl || product?.image_url || fallbackImage;
    const card = document.createElement('article');
    card.className = 'w-[280px] sm:w-[320px] overflow-hidden rounded-xl border border-grillBorder bg-grillCard shadow-lg transition-transform hover:-translate-y-1 hover:shadow-xl';

    const imageFrame = document.createElement('div');
    imageFrame.className = 'relative h-40 overflow-hidden bg-gray-800';
    const imageElement = document.createElement('img');
    imageElement.src = image;
    imageElement.alt = titleText;
    imageElement.loading = 'lazy';
    imageElement.decoding = 'async';
    imageElement.className = 'h-full w-full object-cover transition-transform duration-500 hover:scale-105';
    imageElement.onerror = () => {
      imageElement.onerror = null;
      imageElement.src = fallbackImage;
    };

    const offerBadge = document.createElement('span');
    offerBadge.className = 'absolute left-3 top-3 rounded-full bg-grillRed px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-lg';
    offerBadge.textContent = 'Promoción';
    imageFrame.append(imageElement, offerBadge);

    if (pricing) {
      const priceBadge = document.createElement('span');
      priceBadge.className = 'absolute right-3 top-3 rounded-full border border-grillGold/60 bg-grillDark/90 px-4 py-2 text-lg font-extrabold text-grillGold shadow-lg backdrop-blur';
      priceBadge.textContent = formatCurrency(pricing.price);
      imageFrame.append(priceBadge);
    }

    const content = document.createElement('div');
    content.className = 'space-y-4 p-5';
    const heading = document.createElement('div');
    heading.className = 'flex items-start justify-between gap-3';
    const textGroup = document.createElement('div');
    textGroup.className = 'min-w-0';
    const title = document.createElement('h3');
    title.className = 'font-heading text-lg font-bold text-white';
    title.textContent = titleText;

    textGroup.append(title);
    heading.append(textGroup);

    if (pricing?.basePrice !== null && pricing?.basePrice !== undefined && pricing.basePrice > pricing.price) {
      const originalPrice = document.createElement('span');
      originalPrice.className = 'shrink-0 pt-1 text-sm text-gray-400 line-through';
      originalPrice.textContent = formatCurrency(pricing.basePrice);
      heading.append(originalPrice);
    }

    content.append(heading);
    if (promotion.end_date) {
      const endDate = new Date(promotion.end_date);
      if (Number.isFinite(endDate.getTime())) {
        const validity = document.createElement('p');
        validity.className = 'text-xs text-gray-400';
        validity.textContent = `Válida hasta ${new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(endDate)}`;
        content.append(validity);
      }
    }

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'flex w-full items-center justify-center gap-2 rounded-xl bg-grillRed px-4 py-3 font-bold text-white transition-colors hover:bg-grillRedHover disabled:cursor-not-allowed disabled:opacity-50';
    addButton.disabled = !pricing || (requiresSauce && sauceOptions.length === 0);
    const addIcon = document.createElement('i');
    addIcon.className = 'fa-solid fa-cart-plus';
    const addLabel = document.createElement('span');
    addLabel.textContent = pricing ? 'Agregar' : 'Precio no disponible';
    addButton.append(addIcon, addLabel);
    addButton.addEventListener('click', () => {
      if (!pricing) return;
      if (typeof window.openProductOrderModal !== 'function') {
        showStatus('No se pudo abrir el detalle de la promoción.', 'error');
        return;
      }

      window.openProductOrderModal({
        name: titleText,
        description: descriptionText,
        image,
        price: pricing.price,
        details: [],
        sauceChoices: requiresSauce ? sauceOptions : []
      }, addButton);
    });
    content.append(addButton);
    card.append(imageFrame, content);
    return card;
  }

  async function loadPromotions() {
    if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
      showStatus('No se configuró la conexión con Supabase.', 'error');
      return;
    }

    const endpoint = new URL('/rest/v1/promotions', config.supabaseUrl);
    endpoint.search = new URLSearchParams({
      select: 'id,name,description,discount_type,discount_value,start_date,end_date,promo_days,price,image_url,product:products!promotions_product_id_fkey(name,price,image_url)',
      is_active: 'eq.true',
      is_visible: 'eq.true',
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
      const promotionsWithoutDays = promotions.filter(promotion => {
        return !Array.isArray(promotion.promo_days)
          || !promotion.promo_days.some(day => Number.isInteger(day) && day >= 0 && day <= 6);
      }).length;
      if (currentPromotions.length === 0) {
        const message = promotionsWithoutDays
          ? `No hay promociones vigentes hoy. ${promotionsWithoutDays} ${promotionsWithoutDays === 1 ? 'promoción no tiene' : 'promociones no tienen'} un día asignado en Supabase.`
          : 'Por el momento no hay promociones vigentes para hoy.';
        showStatus(message, promotionsWithoutDays ? 'error' : 'info');
        return;
      }

      list.replaceChildren(...currentPromotions.map(createPromotionCard));
      const promotionCountLabel = currentPromotions.length === 1
        ? '1 promoción'
        : `${currentPromotions.length} promociones`;
      const statusMessage = `${promotionCountLabel} vigente${currentPromotions.length === 1 ? '' : 's'} para hoy.`;
      const unassignedMessage = promotionsWithoutDays
        ? ` ${promotionsWithoutDays} ${promotionsWithoutDays === 1 ? 'promoción no tiene' : 'promociones no tienen'} un día asignado en Supabase.`
        : '';
      showStatus(statusMessage + unassignedMessage, promotionsWithoutDays ? 'error' : 'info');
    } catch (error) {
      console.error('No se pudieron cargar las promociones desde Supabase:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      const staffRolePermissionDenied = errorMessage.includes('permission denied for function current_staff_role');
      const message = staffRolePermissionDenied
        ? 'Una política RLS de public.promotions llama a current_staff_role() sin permiso para anon. Revisa esa política en Supabase.'
        : error.status === 401 || error.status === 403
          ? 'Supabase rechazó la consulta. Revisa la clave anon y los permisos SELECT/RLS de public.promotions.'
          : 'No se pudieron cargar las promociones. Verifica la conexión con Supabase.';
      showStatus(message, 'error');
    }
  }

  loadPromotions();
})();
