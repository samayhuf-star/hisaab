# Hisaab pricing decision

Researched 15 Nov 2026 (web search; prices change, re-check before launch).

| App | Model | Entry paid price (India) | Free tier | Source |
|---|---|---|---|---|
| myBillBook | Annual only | Silver ₹399/yr (Android only); Diamond ₹2,599 to ₹3,490/yr for iOS and web | Free trial | mybillbook.in, getapp.com, accountune.com |
| Vyapar | Annual, 3-year saver | Mobile about ₹799 to ₹942/yr; desktop plans ₹3,399 to ₹4,399/yr | Free Android app, basic billing | vyaparapp.in, echai.ventures, accountune.com |
| Accountune | Annual | Lite ₹799/yr (web, Android, iOS) | Free plan, 4-day trial | accountune.com |
| Swipe | Annual | About ₹1,299/yr | Free plan with WhatsApp sharing and sync | getswipe.in |
| Zoho Books | Monthly or annual | Standard ₹749/month billed yearly | Free under ₹25 lakh revenue | accountune.com, echai.ventures |
| Khatabook | Subscription | About ₹156/month (as quoted by a competitor) | Free core app | mybillbook.in (competitor claim) |

## Decision
Superseded by Decision 1 Dec 2026. Kept here as the research that led to the first prices.

Median of the direct mobile competitors is about ₹800 a year. Hisaab sits at or just under that.

- Free tier: 20 bills a month, everything else (parties, items, reports, UPI link and QR, WhatsApp, backup history) free.
- `default` offering: Annual ₹799, Monthly ₹99, no free trial. Entitlement `premium`.
- Variant offering `value` (50/50 experiment): Annual ₹599, Monthly ₹79, no free trial.
- Success metric: revenue per install and free-to-paid conversion, at least 28 days before calling a winner.
- Other countries: set USD base price and let the stores equalise, then lower local prices in lower-income markets. Review by country in RevenueCat Charts after launch.
- Product IDs (to create in App Store Connect and RevenueCat): `hisaab_annual`, `hisaab_monthly`, package ids `$rc_annual`, `$rc_monthly`.


## Decision 15 Nov 2026 (Samay)

Superseded by Decision 1 Dec 2026.
- Free for life: every feature built today (themes, reminders and Remind all, barcode scan, voice input, multiple businesses), up to 50 bills a month in total across all businesses.
- Premium (monthly or yearly, no trial): unlimited bills. RevenueCat paywall only when bill 51 of the month is saved. No upgrade messages before that.
- Later Premium-only features: e-invoice and e-way bill, cloud sync across devices, multiple staff logins.

## Setup status 17 Nov 2026
- RevenueCat project "Hisaab" (96887c41), iOS app appe18729def2, entitlement `premium`, offering `default` ($rc_monthly = hisaab_monthly, $rc_annual = hisaab_yearly) with a RevenueCat paywall attached.
- App Store Connect: subscription group "Hisaab Premium", products hisaab_monthly (₹99) and hisaab_yearly (₹799), 175 territories, equalized from India price. Still needs a review screenshot before submission.

## Decision 1 Dec 2026

Hisaab Premium is four plans. Weekly, monthly, and yearly include a 7-day free trial and then auto-renew. Lifetime is a one-time purchase with no trial and no renewal. The paywall reads the localized price from the RevenueCat offering and falls back to the USD amounts below when that package is missing. Entitlement stays `premium`. The free tier stays 50 bills a month.

| Plan | Fallback price | Trial | RevenueCat package | Product id |
|---|---|---|---|---|
| Weekly | $2.99/week | 7 days | `$rc_weekly` | `hisaab_weekly` |
| Monthly | $5.99/month | 7 days | `$rc_monthly` | `hisaab_monthly` |
| Yearly | $29.99/year | 7 days | `$rc_annual` | `hisaab_yearly` |
| Lifetime | $39.99 one-time | none | `$rc_lifetime` | `hisaab_lifetime` |

Non-Pro users see this paywall after onboarding, with a Close path, Restore Purchases, and links to the Terms of Use and Privacy Policy. The same screen opens from Settings and when the free bill limit is reached.
