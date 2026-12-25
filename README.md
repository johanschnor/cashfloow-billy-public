<img src="icon.png" alt="" width="72" height="72">

# Cashfloow for Billy

**Ask Claude about your company's cash, straight from Billy.** An extension for Claude Desktop (MCP server) that gives Claude finished analyses of your accounts in the Danish accounting system [Billy](https://www.billy.dk) instead of raw bookkeeping: when cash is lowest over the next 13 weeks, which customers tie up money and are getting slower to pay, sales forecasts, what looks wrong, and what to reorder.

It runs on your own computer with your own Billy access token, and only reads: nothing is ever written to Billy.

**Free and open source (MIT).** **[Download for Claude Desktop](https://github.com/johanschnor/cashfloow-billy-public/releases/latest/download/cashfloow-billy.mcpb)** · [Product page and guide](https://johanschnor.github.io/cashfloow-billy/)

It builds on [Cashfloow](https://github.com/johanschnor/cashfloow), which is the same for e-conomic. The tests run against a simulated Billy, so compare the first figures with your own books and open an issue (without customer data) if something differs.

## Get started

1. In Billy, go to **Settings → Access tokens → Create access token** and copy the token.
2. Download [cashfloow-billy.mcpb](https://github.com/johanschnor/cashfloow-billy-public/releases/latest/download/cashfloow-billy.mcpb), double-click it, and paste the token into the extension's field, never into the chat.
3. Ask: *"Will we run out of money before summer? Use Billy."*

**Any other MCP client (Node.js 18+):**

```json
{
  "mcpServers": {
    "cashfloow-billy": {
      "command": "npx",
      "args": ["-y", "cashfloow-billy"],
      "env": { "BILLY_ACCESS_TOKEN": "…", "CASHFLOOW_LANG": "en" }
    }
  }
}
```

Leave out `CASHFLOOW_LANG` for Danish.

## Privacy

- **Private persons are hidden from the start.** Claude sees `[[PERSON_1]]` instead of the name, and you can ask on with the code. Companies keep their names. Billy's own mark for private persons is used; without it, the CVR number and the name decide, which can be wrong. Turn it off with `CASHFLOOW_PRIVACY=off` or in the extension's settings.
- **Read-only.** Nothing is created, changed or deleted in Billy.
- **No middleman.** Data goes from Billy to your computer, and the finished analyses go to Claude.
- **Local log.** `~/.cashfloow/audit.jsonl` shows when each tool was called and how many values were hidden, never the values. Turn it off with `CASHFLOOW_AUDIT_LOG=off`.

## What it does

- **Cash forecast:** bank balance week by week for 13 weeks, the lowest week and why, with customers, suppliers, fixed costs and VAT.
- **Cash risk:** the probability of going below a limit, from simulated paths, with a backtest of the forecast.
- **Customers tying up cash:** overdue amounts, how late each customer pays, and whether they are getting slower.
- **Suppliers:** how many days before or after the due date you pay. In Billy each payment is linked to its bill, so these dates are exact.
- **Sales forecast** month by month with intervals, the model chosen by testing several on your own figures.
- **Anomalies:** possible duplicate invoices, unusual amounts and unusually late payments.
- **Reordering** from sales per product. Billy has no stock levels or cost prices, so stock-based figures are not available.
- Works on a made-up sample company without any keys.

## Tools

| Tool | What it answers |
|---|---|
| `virksomhedsoverblik` | Key figures and main findings |
| `kunder_der_binder_penge` | Customers ranked by overdue amount, delay or trend |
| `kunde` | One customer's payment behaviour and unpaid invoices |
| `ubetalte_fakturaer` | Who to remind, and outstanding by age |
| `betalingstid_pr_maaned` | Are customers getting slower to pay? |
| `leverandoerer` | Spend by supplier and country, and when you pay |
| `likviditetsprognose` | Bank balance week by week, with scenarios |
| `likviditetsrisiko` | Probability of going below a minimum |
| `salgsprognose` | Sales for the coming months with intervals |
| `afvigelser` | Duplicates, unusual amounts, late payments |
| `lageroverblik`, `genbestilling`, `vare` | Sales patterns and reorder points per product |

Tool names are Danish by default; tick *English* in the extension's settings for English names and answers. The extension also includes Cashfloow's freight tools, which run on a made-up sample webshop.

## Requirements

- Claude Desktop on Mac or Windows
- A company in Billy and an access token from Billy (Settings → Access tokens)

## Development

`npm install`, then `npm run build:mcpb`, which writes `dist/cashfloow-billy.mcpb`.

Not affiliated with, endorsed by or developed by Billy or Shine. Questions: contact.offlist@gmail.com
