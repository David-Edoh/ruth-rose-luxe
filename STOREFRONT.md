# Ruth Rose Luxe storefront

## Local setup

Use Node.js 24. Run `npm ci` and `npm run dev -- --hostname 127.0.0.1`. Open [the shop](http://127.0.0.1:3000/) and [the dashboard](http://127.0.0.1:3000/admin). Choose a password of 14–256 characters on the dashboard the first time. Use a unique passphrase and keep it in your password manager. First-time setup is available only in development on localhost with a local database.

The site creates `data/store.db` on first use. This SQLite database holds inventory, copy, uploaded images, a local password verifier and expiring sessions. Keep the entire data folder private and out of version control. Stop the server before making a full backup of this folder. The initial catalog in [app/catalog.ts](app/catalog.ts) seeds an empty database once.

## Running the shop

- **Products** lets you add an item or select one to change its price, text, category or photo. Use a JPG, PNG or WebP under 4 MB. Deleting an item clears any lookbook slots that used it.
- **Lookbook** pairs each portrait with one highlighted product and up to two related picks. Use None to leave a slot empty.
- **Instagram Reels** manages the carousel on the shop’s **Testimonials** tab (`#videos`). Choose **Add Reel** and paste a public link. The dashboard requests the cover from Instagram and shows a preview. If unavailable, retry or upload a portrait cover under 4 MB. Use **Preview Reel** to check playback. If it says “Watch on Instagram”, choose another video. Enter a short title and save. The shop stores a copy of the cover with the video entry. New videos appear first.
- To edit a video, select it under **Instagram Reels**. Changing the link fetches a new cover. A title edit keeps the existing cover. Use **Fetch Instagram cover** to refresh it or upload your own photo. Removing the last video hides the Testimonials tab. Change its heading under **Website text**.
- **Website text** covers the homepage, shopping prompts, empty states, delivery note, WhatsApp greeting and closing, and footer.
- **Change password** opens `/admin/password`. Enter your current password, then enter your new password twice. Use a different password of 14–256 characters. Saving signs out every device, including the one you’re using. Sign in again with the new password.

Save changes and refresh the storefront to see them. Check the sample inventory, photography, pack sizes and prices before accepting orders. Prices are in naira. Shoppers open a WhatsApp draft addressed to +234 806 689 3151. They can edit it before sending. Confirm availability, delivery and payment in chat. The site keeps wishlist and bag data in the shopper’s browser. It does not record completed orders or charge cards.

## Hosting and transferring edits

[Vercel Hobby](https://vercel.com/docs/plans/hobby) is for non-commercial personal use. For a live shop, choose a commercial plan or another host that permits sales. [Vercel Functions](https://vercel.com/docs/functions/runtimes) cannot persist edits in a project file. The app supports a hosted [Turso libSQL database](https://docs.turso.tech/sdk/ts/reference) for serverless hosting.

1. To keep local changes, run `npm run db:export`. This creates a fresh SQLite snapshot containing only the public catalog, website text, lookbook and uploaded photos. Keep the exported file until you have checked the transfer.
2. With the authenticated Turso CLI, run `turso db create ruth-rose-luxe --from-file ./data/catalog-TIMESTAMP.db`, substituting the printed filename. See [Turso’s import instructions](https://docs.turso.tech/cli/db/create). To start from sample inventory instead, create an empty database.
3. Configure server-only environment variables in the hosting project before deploying. Set `TURSO_DATABASE_URL` to the libSQL database URL and `TURSO_AUTH_TOKEN` to its write-enabled token. Keep them out of source control and never use a NEXT_PUBLIC_ prefix. Use separate databases for previews and production.
4. If the database has no owner, keep your existing `ADMIN_PASSWORD` or set a unique temporary one of 14–256 characters. Deploy and sign in at `/admin`. Your first successful sign-in initializes the database with a salted scrypt hash. Public visitors cannot choose the initial password. An existing database password always takes precedence.
5. Open **Change password**, set a private password, then confirm you can sign in again. You can now remove `ADMIN_PASSWORD` and redeploy. Keep both Turso variables. Retire older deployments that still use environment-only sign-in if they have access to the production database.

Future password changes take effect immediately in the database without a deployment. Changing `ADMIN_PASSWORD` cannot reset an existing account. Keep your password in a password manager. Sessions expire after eight hours. Local and hosted databases are independent after import. On Vercel without database settings, only the sample storefront is available and admin access is disabled.

## Developer-assisted password recovery

The owner can choose **Forgot password?** at `/admin` for instructions. Only a developer with write access to the shop database can issue or cancel a link. No email service is required.

1. Verify the owner independently, for example in person or by calling a private number you already know belongs to them. A message from the public store account alone is insufficient. If you cannot verify the owner, stop.
2. Deploy this version and open `/admin` once to initialize the database tables. Recovery requires an existing owner account.
3. On a trusted computer with Node.js 24 and the project dependencies installed, configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for the correct production database. Set `ADMIN_SITE_URL` to the shop’s canonical HTTPS origin, for example `https://shop.example.com`. Use the developer’s environment or the project’s ignored `.env.local` file. Shell values take precedence. Confirm the domain yourself before issuing a link.
4. From the project directory, run `npm run admin:reset -- --verified` in a private terminal. The flag confirms you performed the identity check. The command prints a link once and replaces any previously issued link.
5. Share the entire link, including everything after the `#`, directly with the verified owner through an established private channel. Anyone with the link can change the password. Keep it out of logs, screenshots, support tickets and shared chat. If it was exposed or sent in error, immediately run `npm run admin:reset -- --revoke` and check with the owner.

The owner has 15 minutes from issuance to open the link and save a new password. Opening it alone does not consume it. If the page is refreshed, reopen the original link. A successful reset signs out all devices and requires a fresh sign-in. Changing the password normally also cancels any unused link.

For local SQLite only, append `--local` to the command. Local mode uses `STORE_SQLITE_PATH` or `data/store.db` and defaults to `http://127.0.0.1:3000`. It rejects non-local origins. To run the automated recovery checks against a disposable SQLite database, run `npm run build` followed by `node --test tests/admin-recovery.test.mjs`.

## Artwork

[public/ruth-rose-luxe.png](public/ruth-rose-luxe.png) was extracted from the two supplied screenshots by comparing their backgrounds. The original colour pixels were retained with a transparency mask. The favicon uses a crop of the same monogram.

The images below were created with the built-in image generation tool. Replace the corresponding WebP files to update the storefront. Portraits need transparent backgrounds, a 2:3 aspect ratio and the model extending to the bottom edge. Product photos work best centred on white with a little clearance all around.

## Image prompts

### public/looks/wave.webp

```text
Photorealistic high-end beauty campaign studio photograph for a luxury Nigerian hair extensions lookbook. Vertical 2:3 portrait, isolated on transparent background. One exceptionally beautiful adult Black Nigerian female model with glowing deep warm brown skin and extremely luxurious, very long jet black thick glossy voluminous BODY WAVE hair extensions with pristine center part, big sculpted cascading bouncy loose S waves full of lustre flowing down over both shoulders to waist. She has a calm confident expression, softly closed plump glossy nude lips, striking soft glam makeup, perfectly groomed brows, luminous highlights on cheekbones and collarbones, and subtle small gold stud earrings. Her torso angled slightly to viewer's left, her face looking directly at camera with a slight tilt. Wearing an elegant pale blush pink satin spaghetti strap cowl neck dress. Arms naturally down. Fashion advertising art direction, sharp realistic detail on strands of her gorgeous flowing hair, studio beauty dish soft lighting, flawless editorial finish. Top of hair fully visible with small clearance, both sides of hair and shoulders in frame, fill frame from crown to natural waist, torso MUST continue right off bottom edge with dress visible. No text, no graphics, no objects. Transparent cutout.
```

### public/looks/pony.webp

```text
Photorealistic high-end beauty campaign studio photograph for a luxury Nigerian hair extensions lookbook. Vertical 2:3 portrait, isolated on transparent background. One exceptionally beautiful adult Black Nigerian female model with glowing deep warm brown skin and a tall dramatic super sleek long straight jet black HIGH PONYTAIL wrapped at the base in hair. The thick ponytail falls down her back to waist on the right side of the frame. She has a calm confident expression, softly closed plump glossy nude lips, striking soft glam makeup, perfectly groomed brows, luminous highlights on cheekbones and collarbones, and subtle medium gold hoop earrings. Her torso turned in profile towards viewer’s left, she is looking over her left shoulder at camera with her head in 3/4 profile. Wearing an elegant soft pearl pink off shoulder satin dress. Arms naturally down. Fashion advertising art direction, sharp realistic detail on strands of her gorgeous flowing hair, studio beauty dish soft lighting, flawless editorial finish. Top of hair fully visible with small clearance, both sides of hair and shoulders in frame, fill frame from crown to natural waist, torso MUST continue right off bottom edge with dress visible. No text, no graphics, no objects. Transparent cutout.
```

### public/looks/curl.webp

```text
Photorealistic high-end beauty campaign studio photograph for a luxury Nigerian hair extensions lookbook. Vertical 2:3 portrait, isolated on transparent background. One exceptionally beautiful adult Black Nigerian female model with glowing deep warm brown skin and very voluminous dark espresso brown KINKY CURLY long hair extensions with very many small defined bouncy ringlets framing her face, falling to her mid torso on both sides. She has a calm confident expression, softly closed plump glossy nude lips, striking soft glam makeup, perfectly groomed brows, luminous highlights on cheekbones and collarbones, and subtle medium gold hoop earrings. She faces forward with a warm joyous smile looking at camera. Wearing an elegant rose pink satin strapless evening dress. Arms naturally down. Fashion advertising art direction, sharp realistic detail on strands of her gorgeous flowing hair, studio beauty dish soft lighting, flawless editorial finish. Top of hair fully visible with small clearance, both sides of hair and shoulders in frame, fill frame from crown to natural waist, torso MUST continue right off bottom edge with dress visible. No text, no graphics, no objects. Transparent cutout.
```

### public/looks/straight.webp

```text
Photorealistic high-end beauty campaign studio photograph for a luxury Nigerian hair extensions lookbook. Vertical 2:3 portrait, isolated on transparent background. One exceptionally beautiful adult Black Nigerian female model with glowing deep warm brown skin and exquisitely long, sleek pin straight glossy black hair extensions with a center part falling perfectly straight over both shoulders all the way down to waist. She has a calm confident expression, softly closed plump glossy nude lips, striking soft glam makeup, perfectly groomed brows, luminous highlights on cheekbones and collarbones, and subtle medium gold hoop earrings. Her torso angled to viewer’s right, her face looking directly at camera, chin lifted slightly. Wearing an elegant dusty rose satin halter neck dress. Arms naturally down. Fashion advertising art direction, sharp realistic detail on strands of her gorgeous flowing hair, studio beauty dish soft lighting, flawless editorial finish. Top of hair fully visible with small clearance, both sides of hair and shoulders in frame, fill frame from crown to natural waist, torso MUST continue right off bottom edge with dress visible. No text, no graphics, no objects. Transparent cutout.
```

### public/looks/silk.webp

```text
Landscape 3:2 wide luxurious abstract blush pink studio photography background for a haircare campaign. A smooth luminous clear light petal pink solid studio backdrop with subtle rosy soft gradient, softly lit. Along the BOTTOM edge a single very fluid undulating wave of billowing sheer pink silk chiffon fabric sweeping from left edge to right, falling and curving in the breeze, gossamer thin rippling folds catching the light, with brighter pink tones in the folds. It enters the left side one third of the way up, arcs gracefully down to bottom center dipping out of frame, and rises again on right. Central and upper 70% completely open negative space, just seamless pastel light pink, no elements in this area. Abstract ethereal, minimal, clean and very delicate pink on pink, soft white highlights. No lettering or logo or graphics or objects, no flowers, no droplets or bubbles, no people.
```

### Product photographs

The product sheet was split into separate files in public/products/ in row order. The filenames are wave.webp, pony.webp, curl.webp, straight.webp, braid.webp, puff.webp, bonnet.webp, clip.webp and scrunchies.webp.

```text
Square 3 by 3 grid contact sheet of NINE distinct high end product photos for a luxury hair extensions ecommerce catalog. Clean studio lighting on seamless pure white (#ffffff) background. Each product is isolated, standing upright in the exact center of its own square with empty white space on ALL sides, fully contained. Each cell is exactly one third of the width and height of this square image. No grid lines or dividers, no props, NO writing or text, no people, no mannequin heads. Highly realistic glossy hair with beautiful fine strand details. 
Top row left: three matching bundles of long luxurious natural black human hair body wave wefts arranged together, each tied at top with a slim dusty pink satin ribbon band, cascading into big glossy S waves at bottom; top center: one long sleek straight jet black high wrap-around ponytail hair extension tied around itself at top, tips sweep to side in a smooth J shape; top right: three long dark espresso brown tightly curled kinky curly hair extension weft bundles with slim dusty pink bands.
Middle row left: three bundles of long pin straight silky jet black human hair wefts, slim dusty pink bands; middle center: one thick very long dark brown braided single ponytail extension with hair wrapped at top; middle right: one jet black fluffy kinky curly puff drawstring ponytail extension.
Bottom row left: one luxurious glossy rose pink satin gathered sleep bonnet laying on side; bottom center: one beautiful large blush pink acetate claw hair clip viewed from side at an angle; bottom right: a pair of glossy pale rose pink satin scrunchies lying on a white surface. 
Catalog cutouts, complete uncropped products. No borders, no shadows except tiny contact shadow.
```
