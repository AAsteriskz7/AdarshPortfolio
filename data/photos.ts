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
];
