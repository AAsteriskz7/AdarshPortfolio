/* The photography page's photos. The images live in public/photos/ as web copies (resized, with all
   GPS and camera data stripped); the originals are in public/photography/.
   Camera settings below were read from the originals. Titles are drafts: rename freely.
   `pick` hangs a photo on the drying line as a large print; every frame on the contact sheet keeps its photo's real shape. Places are kept coarse on purpose. */

export interface Photo {
  slug: string;
  title: string;
  w: number;
  h: number;
  place?: string;
  /** YYYY-MM */
  date?: string;
  /** e.g. "Pixel 10 · f/1.7 · 1/538 · ISO 24" */
  exif?: string;
  pick?: boolean;
  /** where to anchor the crop in a frame that's a different shape, e.g. 'top' to keep a tower's tip */
  focus?: string;
}

const px = (shutter: string, iso: number) => `Pixel 10 · f/1.7 · ${shutter} · ISO ${iso}`;

export const photos: Photo[] = [
  { slug: 'tallulah-gorge', title: 'Down the gorge', w: 1800, h: 2400, place: 'Tallulah Gorge, GA', date: '2026-10', exif: px('1/538', 24), pick: true },
  { slug: 'smokies-panorama', title: 'Every colour on the ridge', w: 3600, h: 1440, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/1825', 32) },
  { slug: 'smokies-last-light', title: 'Last light over the valley', w: 1800, h: 2400, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/851', 28), pick: true },
  { slug: 'moon-through-canopy', title: 'Moon through the canopy', w: 1800, h: 2400, place: 'Smoky Mountains, TN', date: '2026-10', exif: `${px('16s', 391)} · Night Sight`, pick: true },
  { slug: 'fir-and-fall', title: 'Fir and fall', w: 2398, h: 2400, place: 'Great Smoky Mountains', date: '2026-10' },
  { slug: 'blue-ridges', title: 'Blue ridges, all the way out', w: 1800, h: 2400, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/2551', 38) },
  { slug: 'above-the-treeline', title: 'Above the treeline', w: 3600, h: 1563, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/2421', 39) },
  { slug: 'between-the-trunks', title: 'Between the trunks', w: 1800, h: 2400, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/2653', 29) },
  { slug: 'pacific-after-sunset', title: 'Pacific, after sunset', w: 1800, h: 2400, place: 'Off Long Beach, CA', date: '2026-10', exif: px('1/457', 30), pick: true },
  { slug: 'ensenada-coast', title: 'Ensenada coast', w: 1800, h: 2400, place: 'Ensenada, Mexico', date: '2026-11', exif: px('1/5208', 31) },
  { slug: 'atlanta-sunrise', title: 'Atlanta, 6:43 am', w: 1800, h: 2400, place: 'Atlanta, GA', date: '2026-11', exif: px('1/46', 388), pick: true, focus: 'top' },
  { slug: 'neighbourhood-cat', title: 'Neighbourhood cat', w: 1500, h: 2000 },
  { slug: 'golden-hour-walk', title: 'Golden hour walk', w: 1536, h: 2040 },
  // --- Added from Photography-1-001 (titles drafted from the photos — rename freely) ---
  { slug: 'pxl-20260403-1211-frame', title: 'Tuxedo cat in the shade', w: 1800, h: 2400, date: '2026-04', exif: 'Pixel 10 · f/3 · 1/490 · ISO 849' },
  { slug: 'pxl-20261024-2229-frame', title: 'Valley hush at dusk', w: 1800, h: 2400, place: 'Great Smoky Mountains', date: '2026-10', exif: px('1/1151', 30) },
  { slug: 'pxl-20261029-1135-frame', title: 'Bank of America Plaza at dusk', w: 1800, h: 2400, place: 'Atlanta, GA', date: '2026-10', exif: px('1/51', 159), focus: 'top' },
  { slug: 'pxl-20261205-2135-frame', title: 'Tabby in the red leaves', w: 1800, h: 2400, date: '2026-12', exif: 'Pixel 10 · f/3 · 1/28 · ISO 108' },
  { slug: 'pxl-20261215-2247-frame', title: 'Amber horizon', w: 1800, h: 2400, place: 'Atlanta, GA', date: '2026-12', exif: px('1/125', 145), pick: true },
  { slug: 'pxl-20261228-0022-longexp', title: 'Canyon rim sunrise', w: 1800, h: 2400, place: 'Grand Canyon, AZ', date: '2026-12', exif: `${px('1/1325', 30)} · Long Exposure` },
  { slug: 'pxl-20261228-1946-frame', title: 'Red rock road', w: 1800, h: 2400, place: 'Sedona, AZ', date: '2026-12', exif: px('1/1080', 28), pick: true },
  { slug: 'pxl-20261228-2007-frame', title: 'Chapel in the rock', w: 1800, h: 2400, place: 'Sedona, AZ', date: '2026-12', exif: px('1/1221', 28) },
  { slug: 'pxl-20261228-2100-portrait', title: 'Cholla in bloom', w: 1800, h: 2400, place: 'Sedona, AZ', date: '2026-12', exif: `${px('1/1325', 30)} · Portrait` },
  { slug: 'pxl-20261228-2220-frame', title: 'Red rock spire', w: 1800, h: 2400, place: 'Sedona, AZ', date: '2026-12', exif: 'Pixel 10 · f/3 · 1/756 · ISO 49' },
  { slug: 'pxl-20261229-0035-frame', title: 'Pink sky highway', w: 1800, h: 2400, place: 'Arizona', date: '2026-12', exif: px('1/37', 28) },
  { slug: 'pxl-20261229-0036-longexp', title: 'Embers on the ridge', w: 1800, h: 2400, place: 'Arizona', date: '2026-12', exif: `${px('1/851', 443)} · Long Exposure`, pick: true },
  { slug: 'pxl-20261229-2101-frame', title: 'Sun over the crater', w: 2400, h: 2400, place: 'Meteor Crater, AZ', date: '2026-12', exif: 'Pixel 10 · f/2.2 · 1/4367 · ISO 48' },
  { slug: 'pxl-20261229-2101-pano', title: 'Across the impact rim', w: 3600, h: 1179, place: 'Meteor Crater, AZ', date: '2026-12', exif: `${px('1/4132', 29)} · Panorama` },
  { slug: 'pxl-20261230-0004-frame', title: 'Red brick square', w: 1800, h: 2400, place: 'Arizona', date: '2026-12', exif: 'Pixel 10 · f/2.2 · 1/289 · ISO 63', pick: true },
];
