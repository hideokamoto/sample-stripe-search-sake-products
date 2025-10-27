const fs = require('fs');
const path = require('path');
const Stripe = require('stripe');

// コマンドライン引数からAPIキーを取得
const args = process.argv.slice(2);
const apiKeyArg = args.find(arg => arg.startsWith('--apikey='));
if (!apiKeyArg) {
  console.error('Error: --apikey=sk_test_xxx を指定してください');
  process.exit(1);
}

const apiKey = apiKeyArg.split('=')[1];
const stripe = new Stripe(apiKey);

// kyoto.jsonを読み込む
const dataPath = path.join(__dirname, 'data', 'bottles', 'kyoto.json');
const sakeData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

console.log(`📦 ${sakeData.length}件の日本酒を登録します...\n`);

// 価格をパースする関数（複数価格がある場合は最初の価格を使用）
function parsePrice(priceStr) {
  if (!priceStr || priceStr.trim() === '') {
    return 1500; // デフォルト価格
  }
  
  // ¥630/¥945/¥2310/¥5250 のような形式から最初の価格を抽出
  const prices = priceStr.match(/¥(\d+)/g);
  if (prices && prices.length > 0) {
    return parseInt(prices[0].replace('¥', ''));
  }
  
  return 1500;
}

// 商品名を生成する関数
function generateProductName(item) {
  if (item.subname && item.subname.trim() !== '') {
    return `${item.brand} ${item.subname}`;
  }
  return item.brand;
}

// metadata用のフィールドを整形（空文字列は除外）
function cleanMetadata(item) {
  const metadata = {};
  
  const fields = [
    'brand', 'subname', 'type', 'brewery', 'prefecture',
    'ricePolishingRate', 'alcoholContent', 'acidity', 'aminoAcidContent',
    'sakeMeterValue', 'sakeYeast', 'riceForMakingKoji', 
    'sakeRiceExceptForKojiMaking', 'starterCulture',
    'volume', 'breweryYear', 'url'
  ];
  
  fields.forEach(field => {
    if (item[field] && item[field].toString().trim() !== '') {
      // metadataは500文字以下、キーは40文字以下
      const value = item[field].toString().trim();
      if (value.length <= 500) {
        const key = field.length <= 40 ? field : field.substring(0, 40);
        metadata[key] = value;
      }
    }
  });
  
  // 長い説明文は別フィールドに格納（descriptionは別）
  if (item.mariage && item.mariage.trim() !== '') {
    const mariage = item.mariage.trim();
    if (mariage.length <= 500) {
      metadata['mariage'] = mariage;
    }
  }
  
  if (item.matchDrinkingTemperature && item.matchDrinkingTemperature.trim() !== '') {
    const temp = item.matchDrinkingTemperature.trim();
    if (temp.length <= 500) {
      metadata['drinkingTemperature'] = temp;
    }
  }
  
  return metadata;
}

// 登録処理
async function registerProducts() {
  const results = {
    success: [],
    failed: []
  };
  
  for (let i = 0; i < sakeData.length; i++) {
    const item = sakeData[i];
    const productName = generateProductName(item);
    const price = parsePrice(item.price);
    
    try {
      console.log(`[${i + 1}/${sakeData.length}] ${productName}...`);
      
      // Product作成
      const product = await stripe.products.create({
        name: productName,
        description: item.description || '',
        metadata: cleanMetadata(item)
      });
      
      // Price作成
      const priceObj = await stripe.prices.create({
        product: product.id,
        unit_amount: price,
        currency: 'jpy'
      });
      
      results.success.push({
        productName,
        productId: product.id,
        priceId: priceObj.id,
        price: price
      });
      
      console.log(`  ✅ 登録完了: ${product.id} (¥${price})`);
      
    } catch (error) {
      console.error(`  ❌ エラー: ${error.message}`);
      results.failed.push({
        productName,
        error: error.message
      });
    }
    
    // レート制限対策: 少し待機
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // 結果サマリー
  console.log('\n' + '='.repeat(60));
  console.log('📊 登録結果サマリー');
  console.log('='.repeat(60));
  console.log(`✅ 成功: ${results.success.length}件`);
  console.log(`❌ 失敗: ${results.failed.length}件`);
  
  if (results.failed.length > 0) {
    console.log('\n失敗した商品:');
    results.failed.forEach(item => {
      console.log(`  - ${item.productName}: ${item.error}`);
    });
  }
  
  // 結果をJSONで保存
  fs.writeFileSync(
    'registration_results.json',
    JSON.stringify(results, null, 2)
  );
  console.log('\n📄 詳細結果を registration_results.json に保存しました');
}

// 実行
registerProducts().catch(error => {
  console.error('致命的なエラー:', error);
  process.exit(1);
});

