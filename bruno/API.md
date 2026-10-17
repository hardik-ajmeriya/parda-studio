# Parda Studio API (v1 plan)

All responses: `{ "success": true, "data": … }` or `{ "success": false, "error": { "code", "message", "fields" } }`. Money is whole rupees (integer). Sample data only.

| # | Method | Path | Auth | Saves to Bruno vars |
|---|---|---|---|---|
| 1 | POST | `/api/auth/login` | public | accessToken |
| 2 | POST | `/api/auth/refresh` | public | accessToken |
| 3 | GET | `/api/auth/me` | admin token | — |
| 4 | POST | `/api/auth/logout` | admin token | — |
| 5 | GET | `/api/fabrics` | public | fabricId, fabricSlug |
| 6 | GET | `/api/fabrics/{{fabricSlug}}` | public | — |
| 7 | POST | `/api/quotes/estimate` | public | — |
| 8 | POST | `/api/quotes` | public | quoteId, quoteNumber, publicToken, leadId |
| 9 | GET | `/api/quotes/public/{{publicToken}}` | public | — |
| 10 | POST | `/api/visits/book` | public | visitId |
| 11 | POST | `/api/ai/stylist/chat` | public | chatSessionId |
| 12 | GET | `/api/admin/leads` | admin token | — |
| 13 | GET | `/api/admin/leads/{{leadId}}` | admin token | — |
| 14 | POST | `/api/admin/leads` | admin token | walkInLeadId |
| 15 | PATCH | `/api/admin/leads/{{leadId}}` | admin token | — |
| 16 | POST | `/api/admin/leads/{{leadId}}/ai-summary` | admin token | — |
| 17 | POST | `/api/admin/leads/{{leadId}}/ai-reply` | admin token | — |
| 18 | GET | `/api/admin/quotes` | admin token | — |
| 19 | GET | `/api/admin/quotes/{{quoteId}}` | admin token | windowId |
| 20 | PATCH | `/api/admin/quotes/{{quoteId}}/windows/{{windowId}}` | admin token | — |
| 21 | PATCH | `/api/admin/quotes/{{quoteId}}` | admin token | — |
| 22 | POST | `/api/admin/quotes/{{quoteId}}/ai-check` | admin token | — |
| 23 | POST | `/api/admin/quotes/{{quoteId}}/send` | admin token | — |
| 24 | GET | `/api/admin/quotes/{{quoteId}}/pdf` | admin token | — |
| 25 | POST | `/api/admin/fabrics` | admin token | newFabricId |
| 26 | PATCH | `/api/admin/fabrics/{{newFabricId}}` | admin token | — |
| 27 | POST | `/api/admin/fabrics/{{newFabricId}}/images` | admin token | — |
| 28 | POST | `/api/admin/fabrics/{{newFabricId}}/ai-description` | admin token | — |
| 29 | PATCH | `/api/admin/fabrics/{{newFabricId}}` | admin token | — |
| 30 | POST | `/api/admin/fabrics/import` | admin token | — |
| 31 | GET | `/api/admin/visits` | admin token | — |
| 32 | POST | `/api/admin/visits` | admin token | fittingVisitId |
| 33 | PATCH | `/api/admin/visits/{{visitId}}` | admin token | — |
| 34 | POST | `/api/admin/visits/route-plan` | admin token | — |
| 35 | POST | `/api/admin/orders` | admin token | orderId |
| 36 | GET | `/api/admin/orders` | admin token | — |
| 37 | PATCH | `/api/admin/orders/{{orderId}}/stage` | admin token | — |
| 38 | POST | `/api/admin/orders/{{orderId}}/payments` | admin token | — |
| 39 | GET | `/api/admin/stats/monthly` | admin token | — |
| 40 | GET | `/api/admin/ai/insights` | admin token | — |
| 41 | POST | `/api/admin/ai/ask` | admin token | — |
| 42 | GET | `/api/admin/settings/pricing` | admin token | — |
| 43 | PUT | `/api/admin/settings/pricing` | admin token | — |

## Data model (MongoDB collections)

| Collection | Main fields |
|---|---|
| users | name, phone (unique), email, passwordHash, role: owner/staff/fitter, isActive |
| fabrics | name, slug, category: curtain/sheer/lining/blind, quality: economy/standard/premium, type, pricePerMetre, widthCm, composition, lightControl, care, stockMetres, lowStockAt, colours[{name, hex, swatchUrl}], images[{url, kind}], description{en, gu, hi}, bestFor[], isActive |
| quotes | number (QT-0001), publicToken, customer{name, phone, area, city, language}, source, leadId, windows[{_id, room, product, fabricId, colour, sheerFabricId, style, lining, hardware, mount, widthCm, heightCm, measured{widthCm, heightCm}, lines[{item, qty, unit, rate, amount}], total}], subtotal, discount{type, value}, gstPercent, gst, total, advancePercent, status: draft/sent/accepted/expired, validUntil |
| leads | customer{…}, source: website/ai_chat/whatsapp/walk_in/call, status: new/called/visit_booked/quote_sent/won/lost, need, notes, quoteId, chatSessionId, aiSummary{text, chance, estimate, nextStep, generatedAt} |
| visits | type: measure/fitting/samples, leadId, quoteId, orderId, customer{…}, address{line1, area, city, pincode}, date, startTime, durationMin, slot, assignedTo, status: booked/done/cancelled, notes, samplesShown[] |
| orders | number, quoteId, customer{…}, stage: advance_paid/stitching/ready_to_fit/fitted/closed, dueDate, total, payments[{amount, method, reference, at}], balance, timeline[{stage, note, at, by}] |
| chatSessions | language, messages[{role, text, at}], context{room, facing, fabricIds}, leadId |
| settings | key: "pricing" → stitching{style: ₹/width}, fullness{style: factor}, liningPerMetre{type}, hardwarePerFt{type}, fittingPerWindow, hemAllowanceCm, gstPercent, roundTo |

## How the price is worked out (server side)

| Step | Formula |
|---|---|
| Widths of fabric | ceil(windowWidthCm × fullness[style] ÷ fabric.widthCm) |
| Fabric metres | widths × (heightCm + hemAllowanceCm) ÷ 100 |
| Fabric cost | metres × fabric.pricePerMetre |
| Stitching | widths × stitching[style] |
| Lining | metres × liningPerMetre[lining] |
| Hardware | ceil(widthCm ÷ 30.48 + 1) ft × hardwarePerFt[hardware] |
| Window total | sum of lines + fittingPerWindow, rounded to roundTo |
| Quote total | sum of windows − discount + GST |

The measured size replaces the customer size once the visit is done.

## Request bodies

### 1. Admin login
`POST /api/auth/login` · expects **200**

Returns a short-lived access token (15 min) in the body and sets a refresh token as an httpOnly cookie.

```json
{
  "phone": "{{adminPhone}}",
  "password": "{{adminPassword}}"
}
```

### 2. Refresh token
`POST /api/auth/refresh` · expects **200**

Uses the refresh cookie. No body.

No body.

### 3. Me
`GET /api/auth/me` · expects **200**

No body.

### 4. Logout
`POST /api/auth/logout` · expects **204**

No body.

### 5. List fabrics
`GET /api/fabrics` · query: `category=curtain&quality=standard&colour=honey&page=1&limit=12` · expects **200**

No body.

### 6. Fabric detail
`GET /api/fabrics/{{fabricSlug}}` · expects **200**

No body.

### 7. Price estimate (no save)
`POST /api/quotes/estimate` · expects **200**

Used by the Design & Quote page on every change. Saves nothing.

```json
{
  "windows": [
    {
      "room": "Living room",
      "product": "curtain_sheer",
      "fabricId": "{{fabricId}}",
      "colour": "Honey",
      "sheerFabricId": "{{sheerId}}",
      "style": "pinch_pleat",
      "lining": "dimout",
      "hardware": "track",
      "mount": "outside",
      "widthCm": 180,
      "heightCm": 210,
      "openFrom": "both_sides"
    },
    {
      "room": "Bedroom",
      "product": "curtain",
      "fabricId": "{{fabricId2}}",
      "colour": "Stone",
      "style": "ripple_fold",
      "lining": "blackout",
      "hardware": "rod",
      "mount": "outside",
      "widthCm": 150,
      "heightCm": 240,
      "openFrom": "one_side"
    }
  ]
}
```

### 8. Create quote (from studio)
`POST /api/quotes` · expects **201**

Also creates a Lead (source: website) and starts the AI summary in the background.

```json
{
  "customer": {
    "name": "Meera Shah",
    "phone": "+919800000001",
    "area": "Kalawad Road",
    "city": "Rajkot",
    "language": "gu"
  },
  "windows": [
    {
      "room": "Living room",
      "product": "curtain_sheer",
      "fabricId": "{{fabricId}}",
      "colour": "Honey",
      "sheerFabricId": "{{sheerId}}",
      "style": "pinch_pleat",
      "lining": "dimout",
      "hardware": "track",
      "mount": "outside",
      "widthCm": 180,
      "heightCm": 210,
      "openFrom": "both_sides"
    },
    {
      "room": "Bedroom",
      "product": "curtain",
      "fabricId": "{{fabricId2}}",
      "colour": "Stone",
      "style": "ripple_fold",
      "lining": "blackout",
      "hardware": "rod",
      "mount": "outside",
      "widthCm": 150,
      "heightCm": 240,
      "openFrom": "one_side"
    }
  ],
  "source": "website",
  "wantsVisit": true,
  "consent": {
    "whatsapp": true,
    "terms": true
  }
}
```

### 9. View quote (customer link)
`GET /api/quotes/public/{{publicToken}}` · expects **200**

No body.

### 10. Book visit
`POST /api/visits/book` · expects **201**

```json
{
  "quoteId": "{{quoteId}}",
  "customer": {
    "name": "Meera Shah",
    "phone": "+919800000001"
  },
  "address": {
    "line1": "[House, street]",
    "area": "Kalawad Road",
    "city": "Rajkot",
    "pincode": "360005"
  },
  "preferredDate": "2026-10-24",
  "slot": "morning",
  "windowsCount": 2,
  "needs": [
    "curtains",
    "sheers"
  ]
}
```

### 11. AI stylist chat
`POST /api/ai/stylist/chat` · expects **200**

Reply plus up to 3 fabric suggestions. Rate limited per IP.

```json
{
  "sessionId": null,
  "message": "My living room gets very hot after 3 pm. What should I choose?",
  "language": "en",
  "context": {
    "room": "Living room",
    "facing": "west",
    "fabricIds": [
      "{{fabricId}}"
    ],
    "quoteId": "{{quoteId}}"
  }
}
```

### 12. List leads
`GET /api/admin/leads` · query: `status=new&source=&q=&page=1&limit=20` · expects **200**

No body.

### 13. Lead detail
`GET /api/admin/leads/{{leadId}}` · expects **200**

No body.

### 14. Add walk-in lead
`POST /api/admin/leads` · expects **201**

```json
{
  "customer": {
    "name": "Pooja Joshi",
    "phone": "+919800000005",
    "area": "Mavdi",
    "city": "Rajkot",
    "language": "en"
  },
  "source": "walk_in",
  "need": "Blinds for office, 3 windows",
  "notes": "Wants grey or white."
}
```

### 15. Update lead status
`PATCH /api/admin/leads/{{leadId}}` · expects **200**

```json
{
  "status": "called",
  "notes": "Called, prefers Saturday morning."
}
```

### 16. AI summary (regenerate)
`POST /api/admin/leads/{{leadId}}/ai-summary` · expects **200**

```json
{}
```

### 17. AI suggested reply
`POST /api/admin/leads/{{leadId}}/ai-reply` · expects **200**

```json
{
  "language": "gu",
  "tone": "friendly",
  "goal": "book_visit",
  "maxWords": 40
}
```

### 18. List quotes
`GET /api/admin/quotes` · query: `status=draft&page=1&limit=20` · expects **200**

No body.

### 19. Quote detail
`GET /api/admin/quotes/{{quoteId}}` · expects **200**

No body.

### 20. Update window after visit
`PATCH /api/admin/quotes/{{quoteId}}/windows/{{windowId}}` · expects **200**

Server recalculates lines and total from the pricing settings.

```json
{
  "measured": {
    "widthCm": 186,
    "heightCm": 212
  },
  "style": "pinch_pleat",
  "lining": "dimout",
  "hardware": "track",
  "photos": []
}
```

### 21. Update discount and terms
`PATCH /api/admin/quotes/{{quoteId}}` · expects **200**

```json
{
  "discount": {
    "type": "flat",
    "value": 500
  },
  "advancePercent": 50,
  "validDays": 15,
  "notes": "Fitting on Saturday."
}
```

### 22. AI check
`POST /api/admin/quotes/{{quoteId}}/ai-check` · expects **200**

Checks size changes, stock and unusual prices. Returns checks: [{level: warn|ok|info, text}].

```json
{}
```

### 23. Send quote on WhatsApp
`POST /api/admin/quotes/{{quoteId}}/send` · expects **200**

```json
{
  "channel": "whatsapp",
  "language": "en",
  "message": "Hi Meera, your final quote for 2 windows is ready. PDF attached. – Parda Studio",
  "attachPdf": true
}
```

### 24. Quote PDF
`GET /api/admin/quotes/{{quoteId}}/pdf` · expects **200**

No body.

### 25. Add fabric
`POST /api/admin/fabrics` · expects **201**

```json
{
  "name": "Honey linen",
  "category": "curtain",
  "quality": "standard",
  "type": "linen_look",
  "pricePerMetre": 450,
  "widthCm": 280,
  "composition": "[Composition]",
  "lightControl": "filtering",
  "care": "[Care method]",
  "stockMetres": 22,
  "lowStockAt": 10,
  "colours": [
    {
      "name": "Honey",
      "hex": "#E2C27B"
    },
    {
      "name": "Sand",
      "hex": "#D9CDB8"
    }
  ],
  "bestFor": [
    "living",
    "bedroom"
  ],
  "isActive": true
}
```

### 26. Update price and stock
`PATCH /api/admin/fabrics/{{newFabricId}}` · expects **200**

```json
{
  "pricePerMetre": 480,
  "stockMetres": 40,
  "isActive": true
}
```

### 27. Upload fabric photos
`POST /api/admin/fabrics/{{newFabricId}}/images` · expects **200**

Multipart upload. Pick a JPG in Bruno before running. Max 5 MB each.

multipart/form-data: `images`, `kind`

### 28. AI description
`POST /api/admin/fabrics/{{newFabricId}}/ai-description` · expects **200**

Returns a draft. Nothing is saved until you PATCH the fabric.

```json
{
  "languages": [
    "en",
    "gu",
    "hi"
  ],
  "tone": "warm",
  "maxWords": 45,
  "useImages": true
}
```

### 29. Save description
`PATCH /api/admin/fabrics/{{newFabricId}}` · expects **200**

```json
{
  "description": {
    "en": "A warm, softly textured plain with a natural slub.",
    "gu": "હની લિનન ગરમ, નરમ ટેક્સચર વાળું કાપડ છે.",
    "hi": "हनी लिनन गर्म, मुलायम बनावट वाला कपड़ा है।"
  }
}
```

### 30. Import price list (CSV)
`POST /api/admin/fabrics/import` · expects **200**

multipart/form-data: `file`, `mode`

### 31. Week calendar
`GET /api/admin/visits` · query: `from=2026-10-19&to=2026-10-24&assignedTo=` · expects **200**

No body.

### 32. Add fitting visit
`POST /api/admin/visits` · expects **201**

```json
{
  "type": "fitting",
  "quoteId": "{{quoteId}}",
  "date": "2026-10-26",
  "startTime": "15:00",
  "durationMin": 90,
  "assignedTo": "{{fitterId}}",
  "address": {
    "line1": "[House, street]",
    "area": "Kalawad Road",
    "city": "Rajkot",
    "pincode": "360005"
  }
}
```

### 33. Mark visit done
`PATCH /api/admin/visits/{{visitId}}` · expects **200**

```json
{
  "status": "done",
  "notes": "Window 1 is 186 cm, not 180.",
  "samplesShown": [
    "Honey",
    "Ivory"
  ]
}
```

### 34. AI route plan
`POST /api/admin/visits/route-plan` · expects **200**

```json
{
  "date": "2026-10-21",
  "startFrom": "shop"
}
```

### 35. Create order from quote
`POST /api/admin/orders` · expects **201**

```json
{
  "quoteId": "{{quoteId}}",
  "advance": {
    "amount": 5000,
    "method": "upi",
    "reference": "UPI-SAMPLE-0001"
  },
  "dueDate": "2026-10-30"
}
```

### 36. Orders board
`GET /api/admin/orders` · query: `stage=&page=1&limit=50` · expects **200**

No body.

### 37. Move to next stage
`PATCH /api/admin/orders/{{orderId}}/stage` · expects **200**

```json
{
  "stage": "stitching",
  "note": "Sent to tailor.",
  "dueDate": "2026-10-28"
}
```

### 38. Add payment
`POST /api/admin/orders/{{orderId}}/payments` · expects **201**

```json
{
  "amount": 5000,
  "method": "cash",
  "reference": ""
}
```

### 39. Monthly stats
`GET /api/admin/stats/monthly` · query: `month=2026-10` · expects **200**

No body.

### 40. AI weekly insights
`GET /api/admin/ai/insights` · query: `week=2026-W43` · expects **200**

No body.

### 41. Ask about your shop
`POST /api/admin/ai/ask` · expects **200**

```json
{
  "question": "Which fabric sold most this month?"
}
```

### 42. Get pricing rules
`GET /api/admin/settings/pricing` · expects **200**

No body.

### 43. Update pricing rules
`PUT /api/admin/settings/pricing` · expects **200**

Owner only. Sample numbers; replace with the shop price list. gstPercent to confirm with the shop.

```json
{
  "stitching": {
    "eyelet": 150,
    "pinch_pleat": 250,
    "ripple_fold": 300
  },
  "fullness": {
    "eyelet": 2.0,
    "pinch_pleat": 2.5,
    "ripple_fold": 2.2
  },
  "liningPerMetre": {
    "standard": 120,
    "dimout": 180,
    "blackout": 240
  },
  "hardwarePerFt": {
    "rod": 90,
    "track": 140
  },
  "fittingPerWindow": 300,
  "hemAllowanceCm": 30,
  "gstPercent": 0,
  "roundTo": 10
}
```
