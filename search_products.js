const Stripe = require('stripe');

// コマンドライン引数をパース
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    apikey: null,
    brand: null,
    brewery: null,
    type: null,
    prefecture: null,
    minPrice: null,
    maxPrice: null,
    ricePolishingRate: null,
    limit: 10
  };
  
  args.forEach(arg => {
    if (arg.startsWith('--apikey=')) {
      options.apikey = arg.split('=')[1];
    } else if (arg.startsWith('--brand=')) {
      options.brand = arg.split('=')[1];
    } else if (arg.startsWith('--brewery=')) {
      options.brewery = arg.split('=')[1];
    } else if (arg.startsWith('--type=')) {
      options.type = arg.split('=')[1];
    } else if (arg.startsWith('--prefecture=')) {
      options.prefecture = arg.split('=')[1];
    } else if (arg.startsWith('--min-price=')) {
      options.minPrice = parseInt(arg.split('=')[1]);
    } else if (arg.startsWith('--max-price=')) {
      options.maxPrice = parseInt(arg.split('=')[1]);
    } else if (arg.startsWith('--rice-polishing-rate=')) {
      options.ricePolishingRate = arg.split('=')[1];
    } else if (arg.startsWith('--limit=')) {
      options.limit = parseInt(arg.split('=')[1]);
    }
  });
  
  return options;
}

// Stripe Query Languageでの検索クエリを構築
function buildQuery(options) {
  const conditions = [];
  
  if (options.brand) {
    conditions.push(`metadata['brand']:'${options.brand}'`);
  }
  
  if (options.brewery) {
    conditions.push(`metadata['brewery']:'${options.brewery}'`);
  }
  
  if (options.type) {
    conditions.push(`metadata['type']:'${options.type}'`);
  }
  
  if (options.prefecture) {
    conditions.push(`metadata['prefecture']:'${options.prefecture}'`);
  }
  
  if (options.ricePolishingRate) {
    conditions.push(`metadata['ricePolishingRate']:'${options.ricePolishingRate}'`);
  }
  
  return conditions.join(' AND ');
}

// 価格範囲でフィルタリング
function filterByPrice(products, minPrice, maxPrice) {
  if (!minPrice && !maxPrice) {
    return products;
  }
  
  return products.filter(product => {
    if (!product.default_price) return false;
    
    // Productのdefault_priceから実際の価格を取得
    const price = product.default_price;
    if (typeof price === 'string') {
      // price IDの場合は後で解決が必要
      return true;
    }
    
    const amount = price.unit_amount || 0;
    
    if (minPrice && amount < minPrice) return false;
    if (maxPrice && amount > maxPrice) return false;
    
    return true;
  });
}

// 商品情報を整形して表示
function displayProduct(product, index) {
  console.log(`\n${index + 1}. ${product.name}`);
  console.log('─'.repeat(60));
  
  if (product.description) {
    console.log(`📝 ${product.description}`);
  }
  
  // metadata表示
  const metadata = product.metadata;
  const keyLabels = {
    'brand': 'ブランド',
    'subname': 'サブネーム',
    'type': '種類',
    'brewery': '酒造',
    'prefecture': '都道府県',
    'ricePolishingRate': '精米歩合',
    'alcoholContent': 'アルコール度',
    'acidity': '酸度',
    'aminoAcidContent': 'アミノ酸度',
    'sakeMeterValue': '日本酒度',
    'sakeYeast': '酵母',
    'riceForMakingKoji': '麹米',
    'sakeRiceExceptForKojiMaking': '掛米',
    'starterCulture': '酒母',
    'volume': '容量',
    'drinkingTemperature': '適正温度',
    'mariage': '料理との相性'
  };
  
  console.log('\n📋 詳細情報:');
  Object.keys(keyLabels).forEach(key => {
    if (metadata[key]) {
      console.log(`   ${keyLabels[key]}: ${metadata[key]}`);
    }
  });
  
  // 価格情報
  if (product.default_price) {
    const price = product.default_price;
    if (typeof price === 'object' && price.unit_amount) {
      console.log(`\n💰 価格: ¥${price.unit_amount.toLocaleString()}`);
    } else {
      console.log(`\n💰 価格ID: ${price}`);
    }
  }
  
  console.log(`🔗 Product ID: ${product.id}`);
}

// 検索実行
async function searchProducts() {
  const options = parseArgs();
  
  if (!options.apikey) {
    console.error('Error: --apikey=sk_test_xxx を指定してください');
    console.log('\n使用方法:');
    console.log('  node search_products.js --apikey=sk_test_xxx [オプション]');
    console.log('\nオプション:');
    console.log('  --brand=ブランド名');
    console.log('  --brewery=酒造名');
    console.log('  --type=種類 (例: 純米吟醸)');
    console.log('  --prefecture=都道府県');
    console.log('  --rice-polishing-rate=精米歩合');
    console.log('  --min-price=最小価格');
    console.log('  --max-price=最大価格');
    console.log('  --limit=結果数 (デフォルト: 10)');
    process.exit(1);
  }
  
  const stripe = new Stripe(options.apikey);
  
  try {
    console.log('🔍 検索中...\n');
    
    // 検索クエリを構築
    const query = buildQuery(options);
    
    let searchParams = {
      limit: options.limit
    };
    
    if (query) {
      searchParams.query = query;
    }
    
    // Product検索
    const products = await stripe.products.search(searchParams);
    
    // 価格範囲でフィルタリング
    let filteredProducts = products.data;
    if (options.minPrice || options.maxPrice) {
      // 価格IDを解決してフィルタリング
      filteredProducts = await Promise.all(
        products.data.map(async (product) => {
          if (product.default_price && typeof product.default_price === 'string') {
            const price = await stripe.prices.retrieve(product.default_price);
            product.default_price = price;
          }
          return product;
        })
      );
      filteredProducts = filterByPrice(filteredProducts, options.minPrice, options.maxPrice);
    }
    
    console.log(`📊 検索結果: ${filteredProducts.length}件`);
    
    if (filteredProducts.length === 0) {
      console.log('該当する商品が見つかりませんでした。');
      return;
    }
    
    // 結果表示
    filteredProducts.forEach((product, index) => {
      displayProduct(product, index);
    });
    
    console.log('\n' + '='.repeat(60));
    console.log(`合計: ${filteredProducts.length}件`);
    
  } catch (error) {
    console.error('❌ エラー:', error.message);
    process.exit(1);
  }
}

// 実行
searchProducts();

