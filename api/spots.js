import { createSpots } from '../server/portal.mjs';

const spots = createSpots();
export const GET = spots.GET;
export const POST = spots.POST;
