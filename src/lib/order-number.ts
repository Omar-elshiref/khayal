/** Khayal order numbers: 4 random digits, 1000–9999 (the caller makes sure it is not already taken). */
export const randomOrderNumber = (rng: () => number = Math.random) => 1000 + Math.floor(rng() * 9000);
