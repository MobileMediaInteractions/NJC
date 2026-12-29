import "server-only";

import { getSiteOrigin } from "@/lib/origin";

/** Where invited people find their private screenings. */
export const courierCutPath = "/courier-cut";
export const courierCutUrl = () => `${getSiteOrigin()}${courierCutPath}`;
