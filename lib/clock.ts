/** The time scales of the game. Everything that needs one takes it from here, so the clock, the aircraft and the wind stay in step. */

/** Motion on the ground runs at 5x real time. */
export const MOTION = 5
/** Share of that speed kept in the air: at the full 5x, arrivals crossed the map like rockets. */
export const AIR = 0.5
/** Hours on the game clock in one second of play. A 12 hour shift takes 2 hours to play, so a minute on the clock lasts 10 seconds. */
export const CLOCK = 12 / 7200
/** Hours on the game clock in one minute of play. */
export const MINUTE = CLOCK * 60
