# Live product preview and artwork

## Shopping experience

- Homepage slides rotate every 3.5 seconds except during pause, hover, keyboard focus or reduced motion. The banner uses a shorter image and reserves room for the longest slide.
- On customisable product details, choose **Explore in 360°**. On the customiser, drag to rotate, use arrow keys or choose front, side, back or top. View zoom changes the camera only. Print layout switches to flat artwork and supports drag positioning. Without WebGL the flat view remains available.
- Upload JPEG, PNG or WebP up to 8 MB. The authenticated upload service accepts 200–12,000 px per side. Guests preview locally. Sign in before uploading to save a design.
- Choose output dimensions between 64 and 4096 pixels per side. The artwork is cropped to those proportions and fitted inside the selected variant with margins as needed. Fit product restores its print dimensions. The physical size, stock and price still come from the selected variant.
- Enhance applies a preset. Adjust brightness, contrast, saturation, warmth and sharpness independently. Download artwork exports a PNG at the chosen dimensions, without the product model.
- AI upscale uses the local 2× RDN from @upscalerjs/default-model via TensorFlow.js. It runs on demand in overlapping tiles for sources up to 2048 px per side. No external AI key or cloud photo transfer is needed for this operation. Processing speed depends on the device. Cancel stops between tiles. Undo restores the original and product output size.

## Implementation and limits

The web shop uses artwork.ts for the crop and adjustments, upscale.ts for inference, design-view.tsx for controls and product-scene.ts for Three.js geometry, lighting, shadows and on-demand rendering. The renderer and AI code are separate lazy bundles. The shared procedural models approximate frames, bound products, print surfaces, calendars, mugs, cushions and gifts. They are not scans or manufacturing proofs. Special shapes, embellishments, collages and multi-page interiors need product-specific assets and templates for exact matching. Confirm physical dimensions, printable areas, colour reproduction and proof samples with the supplier before fulfilment.

POST /api/v1/customisations stores the original private upload reference and validated editing instructions in the existing cropJson field. The optional crop.edits object contains width, height, brightness, contrast, colour, warmth, sharpness and upscale. No schema migration. The server caps print quality at the retained original resolution after rotation and cropping. Saving records the recipe, not a rendered production file. Continue to use the print review process before manufacture.

## Verification

scripts/verify-design.mjs exercises the detail and customiser routes on a representative customisable product in each of ten collections at 360, 390, 430, 768, 1024, 1366, 1440 and 1600 CSS pixels. Chrome checks cover uploads, tone preset, text, 3D initialisation, layout and on one frame the 2× model, PNG dimensions, rotation and view switching. scripts/verify-phase04.mjs checks validation, persistence, failed low-resolution enlargement, ownership and the signed-in catalogue matrix. scripts/verify-store-preview.mjs covers the carousel and guest storefront. Browser viewport emulation does not measure physical mobile GPU speed.
