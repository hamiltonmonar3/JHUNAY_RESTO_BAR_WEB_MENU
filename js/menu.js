const menuGroups = [
  { name: 'Parrilladas Especiales', sources: ['PARRILLADAS'] },
  { name: 'Cortes al Carbón', sources: ['CORTES ESPECIALES'] },
  { name: 'Pastas & Lasañas', sources: ['Pastas y Lazañas'] },
  { name: 'Pinchos & Menestras', sources: ['MENESTRAS Y PINCHOS'] },
  { name: 'Picaditas para Compartir', sources: ['PICADITAS'] },
  { name: 'Hamburguesas Artesanales', sources: ['HAMBURGUESAS'] },
  { name: 'Salchipapas', sources: ['SALCHIPAPAS'] },
  { name: 'Alitas Crujientes', sources: ['ALITAS (SALSAS VARIAS)'] },
  { name: 'Combos Especiales', sources: ['COMBOS'] },
  { name: 'Guarniciones & Ensaladas', sources: ['Guarniciones', 'Ensaladas'] },
  { name: 'Bebidas', sources: ['BEBIDAS Y MALTEADAS', 'CERVEZAS', 'VINOS'] },
  { name: 'Coctelería', sources: ['MICHELADAS Y CÓCTELES', 'PECERAS Y ESPECIALES'] },
  { name: 'Postres', sources: ['POSTRES'] }
];
const categoryIconRules = [
  ['naviden', 'fa-gifts'],
  ['parrill', 'fa-fire-flame-curved'],
  ['corte', 'fa-drumstick-bite'],
  ['menestra', 'fa-bowl-food'],
  ['pincho', 'fa-utensils'],
  ['picadita', 'fa-plate-wheat'],
  ['salchi', 'fa-hotdog'],
  ['hamburguesa', 'fa-burger'],
  ['alita', 'fa-drumstick-bite'],
  ['combo', 'fa-tags'],
  ['guarnici', 'fa-utensils'],
  ['pasta', 'fa-bowl-food'],
  ['ensalada', 'fa-leaf'],
  ['bebida', 'fa-glass-water'],
  ['malteada', 'fa-glass-water'],
  ['coctel', 'fa-martini-glass-citrus'],
  ['cerveza', 'fa-beer-mug-empty'],
  ['pecera', 'fa-champagne-glasses'],
  ['vino', 'fa-wine-glass'],
  ['postre', 'fa-ice-cream']
];

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      row.push(value.trim());
      value = '';
    } else if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(value.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += character;
    }
  }

  if (value !== '' || row.length > 0) {
    row.push(value.trim());
    if (row.some(cell => cell !== '')) rows.push(row);
  }
  return rows;
}

function slugify(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function parseMenu(text) {
  const categories = [];
  let currentCategory = null;
  let lastProduct = null;

  parseCsv(text.replace(/^\uFEFF/, '')).forEach((row, rowIndex) => {
    const [first = '', description = '', presentation = '', rawPrice = ''] = row;
    const name = first.trim();

    if (!name && !description && !presentation && !rawPrice) return;
    if (name.toLowerCase() === 'producto') return;

    if (name && !description && !presentation && !rawPrice) {
      if (name.toLowerCase().includes('menú por categorías')) return;
      currentCategory = { name, id: slugify(name), products: [] };
      categories.push(currentCategory);
      lastProduct = null;
      return;
    }

    if (!currentCategory) return;

    const productName = name || lastProduct?.name;
    if (!productName) throw new Error(`Producto sin nombre en la fila ${rowIndex + 1}.`);

    const price = Number(rawPrice.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(price)) throw new Error(`Precio inválido para ${productName} en la fila ${rowIndex + 1}.`);

    const productDescription = description || lastProduct?.description || '';
    const previousProduct = currentCategory.products[currentCategory.products.length - 1];
    const product = !name
      ? lastProduct
      : previousProduct?.name === productName && previousProduct.description === productDescription
        ? previousProduct
        : { name: productName, description: productDescription, variants: [] };

    if (product !== previousProduct) currentCategory.products.push(product);
    product.variants.push({ presentation: presentation || 'Estándar', price });
    lastProduct = product;
  });

  return categories.filter(category => category.products.length > 0);
}

function createSideProduct(name, description, itemNames, sourceProducts) {
  const productsByName = new Map(sourceProducts.map(product => [product.name.toLocaleLowerCase('es'), product]));
  const variants = itemNames.flatMap(itemName => {
    const product = productsByName.get(itemName.toLocaleLowerCase('es'));
    if (!product) throw new Error(`No se encontró el acompañamiento ${itemName}.`);
    return product.variants.map(variant => ({
      presentation: itemName,
      itemName,
      price: variant.price
    }));
  });

  return { name, description, variants };
}

function getGuarnicionCount(description) {
  const match = String(description || '').match(/\b(\d+)\s+guarniciones?\b/i);
  return match ? Number(match[1]) : 1;
}

function createWingPortions(products) {
  const portionsBySize = new Map();
  products.forEach(product => {
    const match = product.name.match(/^Alitas\b.*\((\d+)\s+Unidades\)$/i);
    if (!match) return;

    const size = Number(match[1]);
    if (![6, 9, 13].includes(size) || portionsBySize.has(size)) return;
    portionsBySize.set(size, product);
  });

  return [6, 9, 13].flatMap(size => {
    const source = portionsBySize.get(size);
    if (!source) return [];

    return [{
      name: `Alitas (${size} Unidades)`,
      description: `Porción de ${size} unidades. Elige la salsa en el detalle.`,
      image_url: source.image_url || '',
      guarnicionChoices: [],
      guarnicionCount: 0,
      variants: [{
        presentation: 'Estándar',
        price: Number(source.price)
      }]
    }];
  });
}

function getBurgerTypes(products) {
  return [...new Set(products.flatMap(product => {
    const match = product.name.match(/^Hamburguesa(?:\s+Base)?\s+(.+)$/i);
    if (!match || /^opciones\s+base$/i.test(match[1])) return [];
    return [match[1].trim()];
  }))];
}

function createComboModalChoiceGroups(productName, burgerTypes) {
  const comboId = slugify(productName);
  if (!['combo-1', 'combo-2'].includes(comboId)) return [];

  const requiredCount = comboId === 'combo-2' ? 2 : 1;
  const sauceChoices = window.JHUNAY_SAUCE_OPTIONS;
  return [
    {
      key: 'burger',
      prompt: 'Elige el tipo de hamburguesa',
      detailLabel: 'Hamburguesa',
      placeholderText: 'Selecciona una hamburguesa',
      choices: burgerTypes,
      requiredCount,
      unique: requiredCount > 1
    },
    {
      key: 'wing-sauce',
      prompt: 'Elige la salsa de las alitas',
      detailLabel: 'Salsa de alitas',
      placeholderText: 'Selecciona una salsa',
      choices: Array.isArray(sauceChoices) ? sauceChoices : [],
      requiredCount,
      unique: requiredCount > 1
    }
  ];
}

function organizeMenu(categories) {
  const categoriesByName = new Map(categories.map(category => [category.name.toLocaleLowerCase('es'), category]));
  const wingSauces = categoriesByName.get('alitas (salsas varias)')?.products.map(product => product.name.replace(/^Alitas\s*/i, '')) || [];
  const burgerTypes = (categoriesByName.get('hamburguesas')?.products || []).flatMap(product => {
    if (product.name === 'Hamburguesa Opciones Base') return product.variants.map(variant => variant.presentation);
    return [product.name.replace(/^Hamburguesa\s*/i, '')];
  });

  return menuGroups.map(group => {
    let products = group.sources.flatMap(source => categoriesByName.get(source.toLocaleLowerCase('es'))?.products || []);

    if (group.sources.includes('ALITAS (SALSAS VARIAS)')) {
      const portions = products[0]?.variants || [];
      products = [{
        name: 'Alitas Crujientes',
        description: `Salsas disponibles: ${wingSauces.join(', ')}. Incluye papas y ensalada.`,
        choices: wingSauces,
        variants: portions.map(variant => ({
          ...variant,
          presentation: variant.presentation.replace(/Unidades/i, 'Alitas')
        }))
      }];
    }

    if (group.sources.includes('CORTES ESPECIALES')) {
      products = products.map(product => product.name === 'Costilla de Cerdo'
        ? { ...product, choices: wingSauces }
        : product);
    }

    if (group.sources.includes('COMBOS')) {
      products = products.map(product => {
        const requiredCount = product.name === 'Combo 2' ? 2 : 1;
        if (product.name === 'Combo 1' || product.name === 'Combo 2') {
          return {
            ...product,
            choiceGroups: [
              {
                key: 'burger',
                label: 'Tipo de hamburguesa',
                detailLabel: requiredCount === 1 ? 'Hamburguesa' : 'Hamburguesas',
                choices: burgerTypes,
                requiredCount
              },
              {
                key: 'wings',
                label: 'Tipo de salsa',
                detailLabel: requiredCount === 1 ? 'Salsa' : 'Salsas',
                choices: wingSauces,
                requiredCount
              }
            ]
          };
        }
        return product;
      });
    }

    if (group.sources.includes('Guarniciones')) {
      const sideProducts = products;
      products = [
        createSideProduct('Papas Fritas / Al Horno / Salteadas', 'Clásicas crujientes, al horno con salsa de queso o salteadas a la mantequilla.', ['Papas Fritas', 'Papas al horno', 'Papas Salteadas'], sideProducts),
        createSideProduct('Arroz con Menestra / Moros', 'Arroz tradicional con menestra casera o moros sazonados de la casa.', ['Arroz con Menestra', 'Moro Lenteja', 'Moro Choclo', 'Moro Champiñones'], sideProducts),
        createSideProduct('Arroz Blanco / Verduras Salteadas', 'Grano largo suelto o vegetales frescos de temporada salteados al dente.', ['Arroz Blanco', 'Verduras salteadas'], sideProducts),
        createSideProduct('Ensalada del Huerto / César con Pollo', 'Mix de lechugas, aguacate y vinagreta cítrica / Clásica César con crutones y parmesano.', ['Ensalada del Huerto', 'Ensalada Cesar'], categoriesByName.get('ensaladas')?.products || [])
      ];
    }

    if (group.sources.includes('HAMBURGUESAS')) {
      const baseBurger = products.find(product => product.name === 'Hamburguesa Opciones Base');
      const cheesIndex = baseBurger?.variants.findIndex(variant => variant.presentation.toLowerCase() === 'chees');
      if (baseBurger && cheesIndex >= 0) {
        const [cheesPrice] = baseBurger.variants.splice(cheesIndex, 1);
        baseBurger.name = 'Hamburguesa Base';
        baseBurger.description = 'Carne 100% res a la parrilla, vegetales frescos y salsas de la casa.';
        products.push({
          name: 'Hamburguesa Cheeseburger',
          description: 'Carne artesanal, abundante queso cheddar derretido y vegetales frescos.',
          variants: [{ presentation: 'Estándar', price: cheesPrice.price }]
        });
      }
    }

    if (group.sources.includes('BEBIDAS Y MALTEADAS')) {
      const lemonadeProducts = products.filter(product => product.name.toLocaleLowerCase('es').startsWith('limonadas y jugos'));
      if (lemonadeProducts.length > 0) {
        const firstIndex = products.indexOf(lemonadeProducts[0]);
        const combinedProduct = {
          name: 'Limonadas y Jugos de Temporada',
          description: lemonadeProducts[0].description,
          variants: lemonadeProducts.flatMap(product => product.variants)
        };
        products = products.filter(product => !lemonadeProducts.includes(product));
        products.splice(firstIndex, 0, combinedProduct);
      }
    }

    if (group.sources.includes('PECERAS Y ESPECIALES')) {
      products.unshift({
        name: 'Pecera Grande',
        description: 'Cóctel para compartir servido en pecera grande.',
        variants: [{ presentation: 'Estándar', price: 14.99 }]
      });
    }

    return { name: group.name, id: slugify(group.name), products };
  });
}

function categoryIcon(name) {
  const normalizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  return categoryIconRules.find(([keyword]) => normalizedName.includes(keyword))?.[1] || 'fa-utensils';
}

function renderCategoryButton(category, index) {
  const active = index === -1;
  const categoryId = index === -1 ? 'all' : category.id;
  const label = index === -1 ? 'Todo' : category.name;
  const categoryColors = {
    all: 'text-amber-300',
    parrilladas: 'text-orange-400',
    'parrilladas-especiales': 'text-orange-400',
    'cortes-al-carbon': 'text-rose-400',
    'cortes-especiales': 'text-rose-400',
    'pastas-lasanas': 'text-amber-300',
    'pastas-y-lazanas': 'text-amber-300',
    'pinchos-menestras': 'text-lime-400',
    'menestras-y-pinchos': 'text-lime-400',
    'picaditas-para-compartir': 'text-yellow-300',
    picaditas: 'text-yellow-300',
    'hamburguesas-artesanales': 'text-orange-300',
    hamburguesas: 'text-orange-300',
    salchipapas: 'text-yellow-400',
    'alitas-crujientes': 'text-red-400',
    'alitas-salsas-varias': 'text-red-400',
    'combos-especiales': 'text-emerald-400',
    combos: 'text-emerald-400',
    'guarniciones-ensaladas': 'text-green-400',
    guarniciones: 'text-green-400',
    bebidas: 'text-cyan-300',
    'bebidas-y-malteadas': 'text-cyan-300',
    cocteleria: 'text-fuchsia-300',
    'micheladas-y-cocteles': 'text-fuchsia-300',
    cervezas: 'text-amber-300',
    'peceras-y-especiales': 'text-violet-300',
    vinos: 'text-rose-300',
    ensaladas: 'text-lime-300',
    'menu-navideno': 'text-amber-200',
    postres: 'text-pink-300'
  };
  const compactLabels = {
    'Alitas Crujientes': 'Alitas',
    'Combos Especiales': 'Combos',
    'Cortes al Carbón': 'Cortes',
    'Cortes Especiales': 'Cortes',
    'Bebidas y Malteadas': 'Bebidas',
    'Bebidas Alcoholicas': 'Alcohólicas',
    'Bebidas Alcohólicas': 'Alcohólicas',
    'Bebidas y Alcoholicas': 'Alcohólicas',
    'Bebidas y Alcohólicas': 'Alcohólicas',
    'Guarniciones & Ensaladas': 'Guarniciones',
    'Menu Navideño': 'Navideño',
    'Menú Navideño': 'Navideño',
    'Menestras y Pinchos': 'Menestras',
    'Pinchos & Menestras': 'Menestras',
    'Pastas y Lazañas': 'Pastas',
    'Pastas y Lasañas': 'Pastas',
    'Pastas & Lasañas': 'Pastas',
    'Coctelería': 'Alcohólicas',
    'Picaditas para Compartir': 'Picaditas',
    'Hamburguesas Artesanales': 'Hamburguesas'
  };
  const displayLabels = {
    'Parrilladas Especiales': 'Parrilladas',
    'Cortes al Carbón': 'Cortes',
    'Cortes Especiales': 'Cortes',
    'Picaditas para Compartir': 'Picaditas',
    'Hamburguesas Artesanales': 'Hamburguesas',
    'Alitas Crujientes': 'Alitas',
    'Combos Especiales': 'Combos'
  };
  const compactLabel = compactLabels[label] || label;
  const displayLabel = displayLabels[label] || label;
  const icon = index === -1 ? 'fa-utensils' : categoryIcon(category.name);
  const iconColor = categoryColors[categoryId] || 'text-gray-300';
  const activeClasses = active ? 'bg-grillRed text-white shadow-md' : 'bg-grillCard text-gray-300 border border-grillBorder';
  const seasonalClass = categoryId === 'menu-navideno' ? ' christmas-category-chip' : '';
  return `<button type="button" title="${escapeHtml(label)}" onclick="filterCategory('${categoryId}', this)" class="cat-btn${seasonalClass} w-full min-w-0 md:w-auto px-2 md:px-3 py-1.5 md:py-2 rounded-xl text-xs md:text-sm font-semibold flex items-center justify-start gap-1 md:gap-2 text-left ${activeClasses} hover:bg-grillBorder transition-all"><i class="fa-solid ${icon} ${iconColor} w-4 shrink-0 text-center"></i><span class="hidden md:inline">${escapeHtml(displayLabel)}</span><span class="md:hidden">${escapeHtml(compactLabel)}</span></button>`;
}

function imageForProduct(name) {
  const normalizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const imageRules = [
    ['parrillada personal', 'images/parrillada_personal.png'],
    ['parrillada familiar', 'images/parillada_familiar.png'],
    ['ribeye', 'images/ribaye.png'],
    ['picaña gourmet', 'images/picania.png'],
    ['picaña jumbo', 'images/picania_jumbo.png'],
    ['picaña', 'images/picania.png'],
    ['borrego', 'images/borrego.png'],
    ['lomicheese', 'images/Lomo.png'],
    ['lomichees', 'images/Lomo.png'],
    ['matambre de cerdo al limon', 'images/matambre_limon.png'],
    ['matambre de cerdo a la pizza', 'images/matambre_pizza.png'],
    ['matambre', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=800'],
    ['solominio', 'images/solominio.png'],
    ['filete mignon', 'images/filete_mino.png'],
    ['bife de chorizo', 'images/bife_chorizo.png'],
    ['picadita manaba', 'images/picada_manabita.png'],
    ['picadita andina', 'images/picadita_andina.png'],
    ['tuetano', 'images/tuetano.png'],
    ['nachos', 'images/chees_nachos.png'],
    ['alitas', 'images/alitas-x9.png'],
    ['combo 1', 'images/combo1.png'],
    ['combo 2', 'images/combo2.png'],
    ['combo 3', 'images/combo5.png'],
    ['pinchos de camaron', 'images/pincho_camaron.png'],
    ['pinchos de chorizo paisa', 'images/pincho_chorizo.png'],
    ['pinchos de lomo', 'images/pincho_lomo.png'],
    ['pinchos mixto', 'images/pincho_mixto.png'],
    ['pinchos de pollo', 'images/pincho_pollo.png'],
    ['pincho', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&q=80&w=800'],
    ['chicharron', 'images/chicharron.png'],
    ['lomichees', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=800'],
    ['costilla', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=800'],
    ['picaña', 'images/picania.png'],
    ['solomillo', 'https://images.unsplash.com/photo-1615937657715-bc7b4b7962c1?auto=format&fit=crop&q=80&w=800'],
    ['filet mignon', 'https://images.unsplash.com/photo-1615937657715-bc7b4b7962c1?auto=format&fit=crop&q=80&w=800'],
    ['bife', 'https://images.unsplash.com/photo-1615937657715-bc7b4b7962c1?auto=format&fit=crop&q=80&w=800'],
    ['hamburguesa hawaiana', 'images/Hamburguesa_Hawaiana.png'],
    ['hamburguesa jack daniels', 'images/Hamburguesa_Jack_Daniels.png'],
    ['hamburguesa champinones', 'images/Hamburguesa_Champiñones.png'],
    ['hamburguesa', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=800'],
    ['salchipapa monster', 'images/salchi_monster.png'],
    ['salchi-simple', 'images/Salchi-Simple.png'],
    ['salchi-doble', 'images/salchi_doble.png'],
    ['salchicompleta', 'images/Salchicompleta.png'],
    ['salchi', 'https://images.unsplash.com/photo-1585109649139-366815a0d713?auto=format&fit=crop&q=80&w=800'],
    ['papipollo', 'images/Papipollo.png'],
    ['papas', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=800'],
    ['arroz blanco / verduras salteadas', 'images/vegetales_salteados.png'],
    ['arroz con menestra / moros', 'images/moro.png'],
    ['arroz', 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&q=80&w=800'],
    ['spagetty de camaron', 'images/Spagetty_Camaron.png'],
    ['spagetty de pollo', 'images/Spagetty_Pollo.png'],
    ['spaget', 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&q=80&w=800'],
    ['lazaña mixta carne y pollo', 'images/lazaña_mixta.png'],
    ['laza', 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?auto=format&fit=crop&q=80&w=800'],
    ['chicharron', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&q=80&w=800'],
    ['verduras salteadas', 'images/vegetales_salteados.png'],
    ['verduras', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800'],
    ['ensalada', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&q=80&w=800'],
    ['spaghetti', 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&q=80&w=800'],
    ['lasana', 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?auto=format&fit=crop&q=80&w=800'],
    ['batidos de frutas', 'images/Batido_Fresa.png'],
    ['milkshake', 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800'],
    ['batido', 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&q=80&w=800'],
    ['limonada', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=800'],
    ['jugo', 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&q=80&w=800'],
    ['gaseosa', 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&q=80&w=800'],
    ['pilsener', 'images/PILSENER.png'],
    ['club', 'images/Cerveza_CLub.png'],
    ['corona', 'images/Cerveza_Corona.png'],
    ['cerveza', 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?auto=format&fit=crop&q=80&w=800'],
    ['tinto verano', 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=800'],
    ['sangria', 'images/Sangria.png'],
    ['vino hervido', 'images/vino_hervido.png'],
    ['vino', 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&q=80&w=800'],
    ['pecera grande', 'images/Pecera_Grande.png'],
    ['ruleta de shot', 'images/Ruleta_Shot.png'],
    ['micheladas', 'images/michelada.png'],
    ['mojito', 'images/mojito.png'],
    ['margarita', 'images/Margarita.png'],
    ['destornillador', 'images/destornillador.png'],
    ['cuba libre', 'images/Cuba_Libre.png'],
    ['tequila sunrise', 'images/Tequila_Sunrise.png'],
    ['gin tonic', 'images/Gin_Tonic.png'],
    ['daiquiri de fresa', 'images/Daiquirí_Fresa.png'],
    ['sexo en la playa', 'images/Sexo_Playa.png'],
    ['blue lagoon', 'Blue_Lagoon.png'],
    ['coctel de messi', 'images/Coctel_Messi.png'],
    ['martini', 'images/Martini.png'],
    ['pecera', 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=800'],
    ['ruleta', 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=800'],
    ['michelada', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['coctel', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['mojito', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['margarita', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['destornillador', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['cuba libre', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['tequila sunrise', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['gin tonic', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['daiquiri', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['sexo en la playa', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['blue lagoon', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['herbal', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['martini', 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&q=80&w=800'],
    ['cheesecake de frutos rojos', 'images/Cheesecake_Frutos_Rojos.png'],
    ['cheesecake de maracuya', 'images/Cheesecake_Maracuya.png'],
    ['crepe de nutella', 'images/Crepe_Nutella.png'],
    ['crepe de fresa', 'images/Crepe_Fresa.png'],
    ['helado', 'images/Helado.png']
  ];
  const match = imageRules.find(([keyword]) => normalizedName.includes(keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()));
  return match ? match[1] : 'images/parrillada_personal.png';
}

function setDisclosureOpen(toggle, open) {
  const panel = document.getElementById(toggle.getAttribute('aria-controls'));
  if (!panel) return;

  toggle.setAttribute('aria-expanded', String(open));
  panel.classList.toggle('hidden', !open);
  const icon = toggle.querySelector('[data-disclosure-icon]');
  icon?.classList.toggle('fa-chevron-down', !open);
  icon?.classList.toggle('fa-chevron-up', open);

  if (!open || !panel.hasAttribute('data-directional-panel')) return;

  panel.classList.remove('top-full', 'bottom-full', 'mt-2', 'mb-2');
  panel.classList.add('top-full', 'mt-2');
  const toggleRect = toggle.getBoundingClientRect();
  const panelHeight = panel.getBoundingClientRect().height;
  const spaceBelow = window.innerHeight - toggleRect.bottom - 8;
  const spaceAbove = toggleRect.top - 8;
  const openUp = spaceBelow < panelHeight && spaceAbove > spaceBelow;
  panel.classList.toggle('bottom-full', openUp);
  panel.classList.toggle('top-full', !openUp);
  panel.classList.toggle('mb-2', openUp);
  panel.classList.toggle('mt-2', !openUp);
}

function closeDisclosures(except = null) {
  document.querySelectorAll('[data-disclosure-toggle][aria-expanded="true"]').forEach(toggle => {
    if (toggle !== except) setDisclosureOpen(toggle, false);
  });
}

function getSauceChoices(productName) {
  const sauceOptions = window.JHUNAY_SAUCE_OPTIONS;
  return /(?:alitas?|costillas?)/i.test(productName) && Array.isArray(sauceOptions)
    ? sauceOptions
    : [];
}

function renderProduct(product, categoryName = '') {
  const image = product.image_url || imageForProduct(product.name);
  const compactImage = ['Bebidas', 'Coctelería'].includes(categoryName);
  const imageFrameClass = compactImage ? 'relative flex h-24 items-center justify-center overflow-hidden rounded-[20px] bg-gray-800' : 'relative overflow-hidden rounded-t-xl';
  const imageClass = compactImage ? 'h-24 w-24 shrink-0 rounded-[20px] object-contain' : 'w-full h-40 object-cover bg-gray-800';
  const hasMultiChoiceGroup = product.choiceGroups?.some(group => group.requiredCount > 1);
  const cardOverflowClass = hasMultiChoiceGroup ? 'relative z-20 overflow-visible' : 'overflow-hidden';
  const singlePrice = product.variants.length === 1
    ? product.variants[0].price
    : null;
  const lowestPrice = Math.min(...product.variants.map(variant => variant.price));
  const imagePriceLabel = singlePrice === null ? `Desde $${lowestPrice.toFixed(2)}` : `$${lowestPrice.toFixed(2)}`;
  const detailPrice = singlePrice === null ? lowestPrice : singlePrice;
  const hasMultipleVariants = product.variants.length > 1;
  const variantOptionsId = `variant-options-${slugify(product.name)}`;
  const productChoices = getSauceChoices(product.name).length ? [] : product.choices || [];
  const guarnicionChoices = product.guarnicionChoices || [];
  const guarnicionCount = product.guarnicionCount || 0;
  const variantButtons = product.variants.map(variant => {
    const actionLabel = singlePrice !== null ? 'Agregar' : variant.presentation;
    const priceLabel = singlePrice === null ? `<span class="shrink-0 font-bold">$${variant.price.toFixed(2)}</span>` : '';
    const buttonLayout = singlePrice === null ? 'py-2.5 text-sm justify-between' : 'py-3 text-base justify-center';
    const textAlignment = singlePrice === null ? 'text-left' : 'text-center';
    return `
    <button type="button" data-add-product data-product="${escapeHtml(product.name)}" data-item-name="${escapeHtml(variant.itemName || '')}" data-image="${escapeHtml(image)}" data-presentation="${escapeHtml(variant.presentation)}" data-price="${variant.price}" class="w-full bg-grillRed hover:bg-grillRedHover text-white px-4 ${buttonLayout} rounded-xl font-bold transition-colors flex items-center gap-2">
      <span class="${textAlignment}"><i class="fa-solid fa-cart-plus mr-2"></i>${escapeHtml(actionLabel)}</span>
      ${priceLabel}
    </button>`;
  }).join('');
  const singleChoiceSelect = productChoices?.length
    ? `<label class="block text-sm text-gray-300">Tipo de salsa
      <select data-product-choice data-choice-label="Tipo de salsa" data-choice-detail-label="Salsa" aria-label="Tipo de salsa para ${escapeHtml(product.name)}" class="mt-1 w-full bg-grillDark border border-grillBorder rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-grillGold">
          ${productChoices.map(choice => `<option value="${escapeHtml(choice)}">${escapeHtml(choice)}</option>`).join('')}
        </select>
      </label>`
    : '';
  const choiceGroups = (product.choiceGroups || []).map((group, index) => {
    const groupId = `choice-options-${slugify(product.name)}-${slugify(group.key)}`;
    if (group.requiredCount === 1) {
      return `<label class="block text-sm text-gray-300">${escapeHtml(group.label)}
        <select data-product-choice data-choice-label="${escapeHtml(group.label)}" data-choice-detail-label="${escapeHtml(group.detailLabel)}" aria-label="${escapeHtml(group.label)} para ${escapeHtml(product.name)}" class="mt-1 w-full bg-grillDark border border-grillBorder rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-grillGold">
          ${group.choices.map(choice => `<option value="${escapeHtml(choice)}">${escapeHtml(choice)}</option>`).join('')}
        </select>
      </label>`;
    }

    return `<fieldset data-choice-group data-choice-required="${group.requiredCount}" data-choice-label="${escapeHtml(group.label)}" data-choice-detail-label="${escapeHtml(group.detailLabel)}" class="relative space-y-2">
      <button type="button" data-disclosure-toggle aria-expanded="false" aria-controls="${groupId}" class="w-full rounded-xl border border-grillBorder bg-grillDark px-3 py-3 text-left text-sm font-semibold text-gray-200 transition-colors hover:border-grillGold flex items-center justify-between gap-2">
        <span data-disclosure-label>${escapeHtml(group.label)}</span>
        <i data-disclosure-icon class="fa-solid fa-chevron-down text-xs text-grillGold"></i>
      </button>
      <div id="${groupId}" data-disclosure-panel data-directional-panel class="absolute left-0 right-0 top-full z-50 mt-2 hidden max-h-64 overflow-y-auto rounded-xl border border-grillBorder bg-grillDark p-3 shadow-2xl">
        <p class="mb-2 text-xs text-gray-400">Elige ${group.requiredCount}</p>
        <div class="grid grid-cols-2 gap-2">
          ${group.choices.map(choice => `<label class="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-grillBorder px-2 text-xs text-gray-300 has-[:checked]:border-grillRed has-[:checked]:bg-grillRed/10 has-[:checked]:text-white">
            <input type="checkbox" data-product-choice value="${escapeHtml(choice)}" class="h-4 w-4 shrink-0 accent-red-500">
            <span>${escapeHtml(choice)}</span>
          </label>`).join('')}
        </div>
        <p data-choice-count class="mt-2 text-xs text-gray-400" aria-live="polite">0 de ${group.requiredCount} seleccionados</p>
      </div>
    </fieldset>`;
  }).join('');
  const choices = [singleChoiceSelect, choiceGroups].filter(Boolean).join('');
  const variants = hasMultipleVariants
    ? `<button type="button" data-disclosure-toggle aria-expanded="false" aria-controls="${variantOptionsId}" class="w-full bg-grillRed hover:bg-grillRedHover px-4 py-3 rounded-xl font-bold text-base text-white transition-colors flex items-center justify-between gap-2"><span><i class="fa-solid fa-cart-plus mr-2"></i>Agregar</span><i data-disclosure-icon class="fa-solid fa-chevron-down text-xs"></i></button>
      <div id="${variantOptionsId}" data-variant-options data-disclosure-panel class="hidden space-y-2">${variantButtons}</div>`
    : variantButtons;

  return `<article data-guarnicion-choices="${escapeHtml(JSON.stringify(guarnicionChoices))}" data-guarnicion-count="${guarnicionCount}" data-modal-choice-groups="${escapeHtml(JSON.stringify(product.modalChoiceGroups || []))}" class="group w-[280px] sm:w-[320px] flex-none snap-start bg-grillCard border border-grillBorder rounded-xl ${cardOverflowClass} shadow-lg flex flex-col gap-4 hover:border-grillRed/50 transition-all">
    <button type="button" data-product-details-trigger data-product-name="${escapeHtml(product.name)}" data-product-description="${escapeHtml(product.description || '')}" data-product-image="${escapeHtml(image)}" data-product-price="${detailPrice}" aria-label="Ver detalle de ${escapeHtml(product.name)}" class="${imageFrameClass} w-full cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-grillGold">
      <img src="${escapeHtml(image)}" alt="" aria-hidden="true" loading="lazy" decoding="async" class="${imageClass} transition-transform duration-300 hover:scale-105" onerror="this.onerror=null;this.src='images/parrillada_personal.png'">
      <span class="absolute top-3 right-3 rounded-full border border-red-300 bg-grillRed px-3 py-1 text-sm font-bold text-white shadow-lg shadow-red-950/40">${imagePriceLabel}</span>
      <span class="absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">Ver detalle</span>
    </button>
    <div class="px-5 space-y-2">
      <h3 class="font-heading text-lg font-bold text-white">${escapeHtml(product.name)}</h3>
      ${product.description ? `<p class="text-gray-400 text-sm leading-relaxed">${escapeHtml(product.description)}</p>` : ''}
    </div>
    <div class="px-5 pb-5 mt-auto space-y-3">${choices}${variants}</div>
  </article>`;
}

function showChristmasMenuPopup(category) {
  const popup = document.getElementById('christmas-menu-popup');
  const gallery = document.getElementById('christmas-menu-popup-images');
  const closeButton = document.getElementById('christmas-menu-popup-close');
  const menuLink = document.getElementById('christmas-menu-popup-link');
  const closePopup = () => {
    popup.classList.add('hidden');
    popup.classList.remove('flex');
  };

  gallery.innerHTML = category.products.slice(0, 4).map(product => {
    const image = product.image_url || imageForProduct(product.name);
    return `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="eager" decoding="async" onerror="this.onerror=null;this.src='images/parrillada_personal.png'">`;
  }).join('');
  menuLink.href = `#section-${category.id}`;
  closeButton.addEventListener('click', closePopup);
  menuLink.addEventListener('click', closePopup);
  popup.addEventListener('click', event => {
    if (event.target === popup) closePopup();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !popup.classList.contains('hidden')) closePopup();
  });
  popup.classList.remove('hidden');
  popup.classList.add('flex');
  closeButton.focus();
}

function renderMenu(categories) {
  const buttons = document.getElementById('menu-category-buttons');
  const main = document.getElementById('menu-content');
  const sectionTitles = {
    'Parrilladas Especiales': 'Parrilladas',
    PARRILLADAS: 'Parrilladas',
    'Cortes al Carbón': 'Cortes al Carbón',
    'Cortes Especiales': 'Cortes al Carbón',
    'Picaditas para Compartir': 'Picaditas',
    'Hamburguesas Artesanales': 'Hamburguesas',
    'Alitas Crujientes': 'Alitas',
    'Combos Especiales': 'Combos'
  };
  buttons.innerHTML = [renderCategoryButton(null, -1), ...categories.map((category, index) => renderCategoryButton(category, index))].join('');
  main.innerHTML = categories.map(category => `
    <section id="section-${category.id}" data-category="${category.id}" class="menu-section space-y-6">
      <div class="border-l-4 border-grillRed pl-4">
        <h2 class="font-heading text-2xl sm:text-3xl font-extrabold text-white">${escapeHtml(sectionTitles[category.name] || category.name)}</h2>
        <p class="text-gray-400 text-sm">${category.products.length} ${category.products.length === 1 ? 'producto' : 'productos'}</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">${category.products.map(product => renderProduct(product, category.name)).join('')}</div>
    </section>`).join('');
  main.setAttribute('aria-busy', 'false');
  main.classList.remove('hidden');
  filterCategory('all', buttons.querySelector('.cat-btn'));

  const christmasCategory = categories.find(category => category.id.includes('menu-navideno') && category.products.length > 0);
  if (christmasCategory) showChristmasMenuPopup(christmasCategory);

  document.addEventListener('click', event => {
    if (event.target.closest('[data-disclosure-toggle], [data-disclosure-panel], [data-variant-options], [data-add-product]')) return;
    closeDisclosures();
  });

  main.addEventListener('change', event => {
    const checkbox = event.target.closest('[data-product-choice][type="checkbox"]');
    if (!checkbox) return;

    const group = checkbox.closest('[data-choice-group]');
    const limit = Number(group.dataset.choiceRequired);
    let selected = [...group.querySelectorAll('[data-product-choice]:checked')];
    if (selected.length > limit) {
      checkbox.checked = false;
      selected = [...group.querySelectorAll('[data-product-choice]:checked')];
    }

    group.querySelectorAll('[data-product-choice]').forEach(option => {
      option.disabled = !option.checked && selected.length >= limit;
    });
    group.querySelector('[data-choice-count]').textContent = `${selected.length} de ${limit} seleccionados`;
    group.querySelector('[data-disclosure-label]').textContent = selected.length
      ? `${group.dataset.choiceLabel}: ${selected.map(option => option.value).join(' + ')}`
      : group.dataset.choiceLabel;
  });

  main.addEventListener('click', event => {
    const toggleButton = event.target.closest('[data-disclosure-toggle]');
    if (toggleButton) {
      const expanded = toggleButton.getAttribute('aria-expanded') === 'true';
      closeDisclosures(toggleButton);
      setDisclosureOpen(toggleButton, !expanded);
      return;
    }

    const button = event.target.closest('[data-add-product]');
    const productDetailsButton = event.target.closest('[data-product-details-trigger]');
    if (productDetailsButton) {
      const productCard = productDetailsButton.closest('article');
      window.openProductOrderModal({
        name: productDetailsButton.dataset.productName,
        description: productDetailsButton.dataset.productDescription,
        image: productDetailsButton.dataset.productImage,
        price: productDetailsButton.dataset.productPrice,
        sauceChoices: getSauceChoices(productDetailsButton.dataset.productName),
        guarnicionChoices: JSON.parse(productCard.dataset.guarnicionChoices || '[]'),
        guarnicionCount: Number(productCard.dataset.guarnicionCount) || 0,
        modalChoiceGroups: JSON.parse(productCard.dataset.modalChoiceGroups || '[]')
      }, productDetailsButton);
      return;
    }
    if (!button) return;
    const presentation = button.dataset.presentation;
    const card = button.closest('article');
    const incompleteGroup = [...card.querySelectorAll('[data-choice-group]')].find(group => {
      return group.querySelectorAll('[data-product-choice]:checked').length < Number(group.dataset.choiceRequired);
    });
    if (incompleteGroup) {
      incompleteGroup.querySelector('[data-choice-count]').textContent = `Selecciona ${incompleteGroup.dataset.choiceRequired} opciones para continuar`;
      const toggle = incompleteGroup.querySelector('[data-disclosure-toggle]');
      closeDisclosures(toggle);
      setDisclosureOpen(toggle, true);
      return;
    }
    const invalidRequiredSelect = [...card.querySelectorAll('select[data-product-choice][required]')]
      .find(select => !select.reportValidity());
    if (invalidRequiredSelect) return;

    const choiceDetails = [
      ...[...card.querySelectorAll('select[data-product-choice]')].map(select => `${select.dataset.choiceDetailLabel || select.dataset.choiceLabel}: ${select.value}`),
      ...[...card.querySelectorAll('[data-choice-group]')].map(group => {
        const selections = [...group.querySelectorAll('[data-product-choice]:checked')].map(option => option.value);
        return `${group.dataset.choiceDetailLabel || group.dataset.choiceLabel}: ${selections.join(', ')}`;
      })
    ];
    const itemName = button.dataset.itemName || (choiceDetails.length
      ? button.dataset.product
      : presentation === 'Estándar'
      ? button.dataset.product
      : `${button.dataset.product} (${presentation})`);
    window.openProductOrderModal({
      name: button.dataset.product,
      cartName: itemName,
      description: card.querySelector('[data-product-details-trigger]')?.dataset.productDescription || '',
      image: button.dataset.image,
      price: button.dataset.price,
      details: choiceDetails,
      sauceChoices: getSauceChoices(button.dataset.product),
      guarnicionChoices: JSON.parse(card.dataset.guarnicionChoices || '[]'),
      guarnicionCount: Number(card.dataset.guarnicionCount) || 0,
      modalChoiceGroups: JSON.parse(card.dataset.modalChoiceGroups || '[]')
    }, button);
    closeDisclosures();
  });
}

async function loadMenu() {
  const main = document.getElementById('menu-content');
  const buttons = document.getElementById('menu-category-buttons');

  try {
    const config = window.JHUNAY_PROMOTIONS_CONFIG;
    if (!config?.supabaseUrl || !config?.supabaseAnonKey) {
      throw new Error('No se configuró la conexión con Supabase.');
    }

    const headers = {
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${config.supabaseAnonKey}`
    };

    const [categoriesResponse, productsResponse] = await Promise.all([
      fetch(new URL('/rest/v1/categories', config.supabaseUrl) + '?select=id,name,description,is_available_for_orders&order=id&limit=100', { headers }),
      fetch(new URL('/rest/v1/products', config.supabaseUrl) + '?select=id,category_id,name,description,price,image_url,is_available,is_visible_in_digital_menu&order=category_id,id&limit=1000', { headers })
    ]);

    if (!categoriesResponse.ok || !productsResponse.ok) {
      throw new Error('Supabase rechazó la consulta del menú.');
    }

    const categoryRows = await categoriesResponse.json();
    const productRows = await productsResponse.json();
    if (!Array.isArray(categoryRows) || !Array.isArray(productRows)) {
      throw new Error('Supabase respondió con un formato inesperado.');
    }

    const excludedCategoryNames = new Set(['contenedores', 'promociones', 'general']);
    const guarnicionCategory = categoryRows.find(category => slugify(category.name) === 'guarniciones' && category.is_available_for_orders === true);
    const guarnicionChoices = guarnicionCategory
      ? productRows
        .filter(product => product.category_id === guarnicionCategory.id && product.is_available === true && product.is_visible_in_digital_menu === true)
        .map(product => product.name)
      : [];
    const availableCategories = categoryRows.filter(category => category.is_available_for_orders === true && !excludedCategoryNames.has(category.name.toLocaleLowerCase('es')));
    const requiresGuarnicion = category => ['parrilladas', 'cortes'].includes(slugify(category.name));
    if (availableCategories.some(requiresGuarnicion) && guarnicionChoices.length === 0) {
      throw new Error('No hay guarniciones visibles disponibles para Parrilladas y Cortes.');
    }
    const hamburgerCategory = availableCategories.find(category => slugify(category.name) === 'hamburguesas');
    const burgerTypes = hamburgerCategory
      ? getBurgerTypes(productRows.filter(product => product.category_id === hamburgerCategory.id && product.is_available === true && product.is_visible_in_digital_menu === true))
      : [];
    const comboCategory = availableCategories.find(category => slugify(category.name) === 'combos');
    const combosWithChoices = comboCategory
      ? productRows.filter(product => product.category_id === comboCategory.id
        && product.is_available === true
        && product.is_visible_in_digital_menu === true
        && ['combo-1', 'combo-2'].includes(slugify(product.name)))
      : [];
    const requiredComboChoiceCount = combosWithChoices.some(product => slugify(product.name) === 'combo-2') ? 2 : 1;
    if (combosWithChoices.length > 0 && burgerTypes.length < requiredComboChoiceCount) {
      throw new Error('No hay suficientes tipos de hamburguesa visibles para configurar los combos.');
    }
    if (combosWithChoices.length > 0 && (!Array.isArray(window.JHUNAY_SAUCE_OPTIONS) || window.JHUNAY_SAUCE_OPTIONS.length < requiredComboChoiceCount)) {
      throw new Error('No hay suficientes salsas configuradas para los combos con alitas.');
    }

    const categories = availableCategories
      .map(category => {
        const visibleProducts = productRows
          .filter(product => product.category_id === category.id && product.is_available === true && product.is_visible_in_digital_menu === true);
        const products = slugify(category.name) === 'alitas'
          ? createWingPortions(visibleProducts)
          : visibleProducts.map(product => ({
            name: product.name,
            description: product.description || '',
            image_url: product.image_url || '',
            guarnicionChoices: requiresGuarnicion(category) ? guarnicionChoices : [],
            guarnicionCount: requiresGuarnicion(category) ? getGuarnicionCount(product.description) : 0,
            modalChoiceGroups: slugify(category.name) === 'combos' ? createComboModalChoiceGroups(product.name, burgerTypes) : [],
            variants: [{
              presentation: 'Estándar',
              price: Number(product.price)
            }]
          }));

        return {
          name: category.name,
          id: slugify(category.name),
          description: category.description,
          products
        };
      })
      .filter(category => category.products.length > 0);
    if (categories.length === 0) throw new Error('Supabase no tiene productos disponibles.');
    renderMenu(categories);
  } catch (error) {
    main.classList.remove('hidden');
    main.setAttribute('aria-busy', 'false');
    main.innerHTML = `<p role="alert" class="text-center text-red-300">No se pudo cargar el menú. ${escapeHtml(error.message)}</p>`;
    buttons.innerHTML = '';
    console.error(error);
  }
}

loadMenu();
