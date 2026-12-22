/**
 * Photos for each vehicle type, keyed by vehicle_types.slug. Files live in
 * public/images/vehicles. All are free-to-use Pexels photos (see README).
 * `position` is the CSS object-position that keeps the vehicle in frame when
 * the photo is cropped to a card.
 */
export type VehiclePhoto = { src: string; alt: string; position: string };

const PHOTOS: Record<string, VehiclePhoto> = {
  minibus: {
    src: "/images/vehicles/minibus.jpg",
    alt: "A white and green Toyota HiAce minibus parked on a hillside road",
    position: "50% 55%",
  },
  comfort: {
    src: "/images/vehicles/comfort.jpg",
    alt: "A dark Toyota Sienna parked outside a house at night",
    position: "50% 68%",
  },
  coach: {
    src: "/images/vehicles/coach.jpg",
    alt: "A white long-distance coach driving on a highway",
    position: "50% 55%",
  },
};

export function vehiclePhoto(slug: string): VehiclePhoto | null {
  return PHOTOS[slug] ?? null;
}
