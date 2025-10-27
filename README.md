# 関西日本酒データ - Stripe登録ツール

## 概要

京都府の日本酒データをStripeに商品として登録し、検索できるツールです。

### 機能

- **登録**: 日本酒データをStripe Products APIに登録
- **検索**: Stripe Search APIを使用した柔軟な検索

### データソース

- 元データ: [Code-for-SAKE/SAKEOpenData](https://github.com/Code-for-SAKE/SAKEOpenData)
- 対象データ: `data/bottles/kyoto.json`（京都府の日本酒 32件）

### スクリプト

| ファイル | 機能 | 説明 |
|---------|------|------|
| `register_to_stripe.js` | 商品登録 | 日本酒データをStripe Productに登録 |
| `search_products.js` | 商品検索 | Stripe Search APIで商品を検索・表示 |

## セットアップ

```bash
# 依存パッケージをインストール
npm install
```

## 1. 商品登録スクリプト (`register_to_stripe.js`)

### 実行方法

```bash
node register_to_stripe.js --apikey=sk_test_xxxxx
```

または

```bash
npm run register -- --apikey=sk_test_xxxxx
```

### 登録されるデータ

このスクリプトは以下のデータでStripe Productを作成します：

#### Product情報
- **name**: ブランド名 + サブネーム（またはブランド名のみ）
- **description**: 商品説明
- **metadata**: 以下の詳細情報
  - ブランド、サブネーム、種類、酒造、都道府県
  - 精米歩合、アルコール度、酸度、アミノ酸度
  - 日本酒度、酵母、麹米、掛米、酒母
  - 容量、醸造年、URL
  - 料理との相性、適正温度

#### Price情報
- **unit_amount**: データに価格がある場合はその価格、ない場合は1500円
- **currency**: JPY
- **type**: one_time（買い切り）

### 実行結果

実行後、`registration_results.json`に以下の情報が保存されます：

```json
{
  "success": [
    {
      "productName": "商品名",
      "productId": "prod_xxxxx",
      "priceId": "price_xxxxx",
      "price": 1500
    }
  ],
  "failed": []
}
```

## 2. 商品検索スクリプト (`search_products.js`)

登録した商品をStripe Search APIで検索できます。

### 基本的な検索

```bash
# すべての商品を表示（最大10件）
node search_products.js --apikey=sk_test_xxx

# ブランドで検索
node search_products.js --apikey=sk_test_xxx --brand=玉乃光

# 酒造で検索
node search_products.js --apikey=sk_test_xxx --brewery=玉乃光酒造

# 種類で検索
node search_products.js --apikey=sk_test_xxx --type=純米吟醸

# 都道府県で検索
node search_products.js --apikey=sk_test_xxx --prefecture=京都府
```

### 価格範囲で検索

```bash
# 2000円以下の商品
node search_products.js --apikey=sk_test_xxx --max-price=2000

# 1500円〜3000円の商品
node search_products.js --apikey=sk_test_xxx --min-price=1500 --max-price=3000
```

### 精米歩合で検索

```bash
# 精米歩合60%の商品
node search_products.js --apikey=sk_test_xxx --rice-polishing-rate=60
```

### 複数条件の組み合わせ

```bash
# 純米吟醸で1500円以下の商品
node search_products.js --apikey=sk_test_xxx --type=純米吟醸 --max-price=1500

# 玉乃光酒造の純米大吟醸
node search_products.js --apikey=sk_test_xxx --brewery=玉乃光酒造 --type=純米大吟醸
```

### 結果数を指定

```bash
# 最大20件表示
node search_products.js --apikey=sk_test_xxx --limit=20
```

### npm scripts使用

```bash
npm run search -- --apikey=sk_test_xxx --brand=玉乃光
```

## 検索オプション一覧

| オプション | 説明 | 例 |
|-----------|------|-----|
| `--apikey` | Stripe APIキー（必須） | `--apikey=sk_test_xxx` |
| `--brand` | ブランド名 | `--brand=玉乃光` |
| `--brewery` | 酒造名 | `--brewery=玉乃光酒造` |
| `--type` | 種類 | `--type=純米吟醸` |
| `--prefecture` | 都道府県 | `--prefecture=京都府` |
| `--rice-polishing-rate` | 精米歩合 | `--rice-polishing-rate=60` |
| `--min-price` | 最小価格 | `--min-price=1500` |
| `--max-price` | 最大価格 | `--max-price=3000` |
| `--limit` | 結果数 | `--limit=20` |

## 参考情報

- **検索例集**: `SEARCH_EXAMPLES.md` に実際の使用例を詳しく記載
- **データ形式**: `data/bottles/kyoto.json` でデータ構造を確認できます

## 注意事項

- Stripeのテストモードとライブモードで使用するAPIキーが異なります
- レート制限対策のため、商品ごとに100msの待機時間を設けています
- metadataは500文字、キーは40文字の制限があります
- 検索はStripe Search API（Stripe Query Language）を使用します

