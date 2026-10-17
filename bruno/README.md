# Parda Studio API · Bruno collection

1. Open Bruno → Open Collection → pick this folder.
2. Choose the `local` environment (top right) and set the secret `adminPassword`.
3. Run `01-auth/Admin login` first. It saves `accessToken` for every admin request.
4. Run the folders in order (01 → 08). Each request saves the IDs the next one needs (quoteId, leadId, orderId…).
5. Command line: `npm i -g @usebruno/cli` then `bru run --env local` inside this folder.

Fill `sheerId`, `fabricId2` and `fitterId` in the environment after you seed the database.
All names, phones and amounts are sample data. API.md has the full endpoint list, data model and every request body.
