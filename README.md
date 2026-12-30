# Pheesah Fabrics

The React and TypeScript store opens on a rail of fabric swatches. Point to a piece or swipe to bring it forward. Select it to view its price, choose whole yards and see a male or female garment preview. A scroll reveals the searchable collection, filters and price sorting. Customers can compare up to three fabrics and open an itemised WhatsApp enquiry.

## Run and check

```sh
npm install
npm run dev
npm test
npm run test:e2e
npm run build
```

The browser tests need Chromium. Run `npx playwright install chromium` if the local installation is missing. The tests inspect the WhatsApp URLs without sending messages.

## Catalogue

With Supabase configured, the CMS is the catalogue. Only published fabrics appear in the store. An empty catalogue or failed request never substitutes sample products. Without Supabase, update `src/data/products.json` and the matching files in `public/images`. Keep each product ID stable and unique. Saved fabrics and the bag reference these IDs in the visitor's local storage. Prices are numeric naira amounts per yard.

The `image` field supplies the detail view, catalogue and social thumbnail. Use a JPEG accessible at the full public URL. The `tone` field sets the colour filter. Optional numeric `featured` positions order the main rail. Each rail shows up to nine pieces. The full grid lists all fabrics.

## Managing fabrics and photos

New fabrics default to **Published**. Choose **Draft** before saving to keep one off the storefront. The colour picker accepts a six-digit hex code with or without the # sign.

Use **Edit** in CMS or Photos to change the fabric details. A neutral mannequin appears before upload. The main photo supplies the rail and the rotatable preview. New photos use a centred square crop. **Replace** keeps the current publication status. Older separate textures remain available in Photos until deleted and no longer drive previews.

Deleting a main photo in Photos moves the fabric to Drafts and removes its rail position. Add another photo and publish the draft to bring it back. Deleting a fabric in CMS removes the product and its uploaded photos after confirmation.

In **Fabric rail**, check published fabrics in the desired order and choose **Add to rail**. Check pinned fabrics and use **Remove from rail** to unpin them together. The rail holds up to nine pins. When there are no pins, it automatically displays the most recently updated published fabrics.

## Categories and store activity

Run `supabase/store-tools.sql` in the Supabase SQL Editor after `supabase/schema.sql`. Existing installations only need the new file. Reload the storefront and admin after applying it. New categories can then be saved on the Dashboard before adding any fabrics. Without the migration, a category is saved together with its first fabric. Existing fabric assignments stay intact.

The dashboard refreshes every 30 seconds. A visitor is a distinct daily browser ID. A visible storefront checks in every two minutes. Active browsers have checked in or interacted in the past five minutes. Fabric views count product opens. WhatsApp clicks include chat and enquiry links and do not establish whether a message was sent. The counters are estimates, including any test traffic and automated visits. Browser storage restrictions, multiple devices and Do Not Track can affect counts.

The activity feature uses a daily random ID in local storage, skips browsers with Do Not Track enabled, and sends only this ID and the event type. Data rolls over at midnight in Lagos. Older rows are removed on the next visit. Only admins can fetch the summary. No order notes or contact details go into these counters.

## Fabric photography and CMS integration

Open [the local preview tool](http://127.0.0.1:5173/?studio=1) while the dev server is running. Select a JPEG, PNG or WebP image. Crop to a square area containing only the cloth, adjust pattern repeats and rotate either garment. Download the square swatch as a PNG for reuse. Files are decoded in the browser and never sent to a server. Changes are temporary and do not modify the live catalogue.

Use straight-on, evenly lit photographs of flat cloth. Include a full repeat for patterned fabrics. Garment geometry defines the edges, so a transparent source is unnecessary. The renderer mirrors the square swatch at tile boundaries. Creases and shadows in a source photo can repeat, and the preview does not measure physical drape, exact scale, fit or lace transparency.

For future CMS records, supply these optional fields alongside the existing catalogue values.

- `crop` accepts `{ "size": 100, "x": 50, "y": 50, "repeat": 3 }`. Size is a percentage of the shorter edge and offsets are percentages of the remaining space. Repeat controls pattern density. If using an already cropped download, keep size at 100 and enter the desired repeat value.
- `softenShadows` compensates for the broad diagonal folds on the demo Senator images. Leave it off for flat photos. It is ignored for a separate texture.

The rail composites each fabric on two neutral hanger images using their silhouettes and lighting. Keep the front and side plates and their framing together. The mask in `src/lib/textile.ts` is specific to this pair.

The store uses GSAP for transitions and a lazily loaded Three.js scene for rotatable full-body mannequins. The GLB files in `public/models` contain the posed, visible areas of each mannequin. The tunic, trousers, dress and accessories in `src/lib/tailor.ts` complete the figures. Changes to garment coverage may require a corresponding mesh change. Visitors without WebGL see the fabric photo and can order normally. Reduced motion skips automatic animations.

## Before going live

1. Replace sample images, descriptions, prices and preview colours. Set `shop.demo` to `false` in `src/config.ts` after verifying the catalogue.
2. Copy `.env.example` to `.env.local` or set the variables with the hosting provider. Set `VITE_SITE_URL` to the public HTTPS origin, including the protocol. This produces absolute Open Graph links in the built HTML. Vite can infer some hosting URLs on Vercel, Netlify and Cloudflare Pages. Set the explicit origin for a custom domain.
3. On Vercel, deploy the repository including `api/fabric.js` and `vercel.json`. Set the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the build and the function. The function reads only published fabrics and serves the HTML and JPEG preview for each link. CMS edits do not need a rebuild. Without Supabase, Vite still builds the sample catalogue pages as static HTML.
4. Check a shared product URL in WhatsApp on the public domain. Each enquiry contains the product links and codes. WhatsApp controls whether a thumbnail appears and which link to preview.

The default WhatsApp destination is +2347066979130. The customer reviews and sends the message. Availability, payment and delivery are confirmed with the seller. The Supabase CMS foundation lives in `src/components/Admin.tsx` and the one-time database and policy setup is in `supabase/schema.sql`. Open `/admin` to sign in after creating the Auth user and running the SQL file in Supabase SQL Editor.

## Sharing fabrics

Open a published fabric and use **Copy link**. New CMS links use the category, fabric name and a short reference. Old UUID links and renamed fabrics resolve to their current address. The preview uses the main photo, fabric name, category and price per yard. The image URL changes on edits, but social apps may retain their own cached preview.

The homepage uses `public/images/pheesah-share.jpg`. To refresh the design, open `scripts/share-card.html` in Chromium at 1200 × 630 with a device scale of 1 and capture the viewport as a JPEG.

Image credits and font licences are in `public/image-credits.txt` and `public/fonts`.
