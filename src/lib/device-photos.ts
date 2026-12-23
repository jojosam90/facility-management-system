import type { Device } from "@/lib/data";

/**
 * Example product photos per device type (from Wikimedia Commons, used under their licences).
 * Shown until the engineer uploads a photo of the actual installed unit.
 */
export const DEVICE_PHOTOS: Record<Device["type"], { src: string; artist: string; license: string; page: string }> = {
  "Energy meter": {
    src: "/devices/energy-meter.jpg",
    artist: "Asurnipal",
    license: "CC BY-SA 4.0",
    page: "https://commons.wikimedia.org/wiki/File:Vorarlberger_Kraftwerke-Energy_meter_(electro)-01ASD.jpg",
  },
  "Water meter": {
    src: "/devices/water-meter.jpg",
    artist: "Boutboul",
    license: "CC0",
    page: "https://commons.wikimedia.org/wiki/File:WMBUS_Water_Meter_for_submetering.jpg",
  },
  Pressure: {
    src: "/devices/pressure.jpg",
    artist: "Hannes Grobe",
    license: "CC BY 3.0",
    page: "https://commons.wikimedia.org/wiki/File:Manometer-a_hg.jpg",
  },
  Gateway: {
    src: "/devices/gateway.jpg",
    artist: "Celineyy",
    license: "CC BY-SA 3.0",
    page: "https://commons.wikimedia.org/wiki/File:Industrial_wireless_access_point.JPG",
  },
  Occupancy: {
    src: "/devices/occupancy.jpg",
    artist: "Jack LaRosa",
    license: "Public domain",
    page: "https://commons.wikimedia.org/wiki/File:Front-Fresnel_type.JPG",
  },
  "Temp/Humidity": {
    src: "/devices/temp-humidity.jpg",
    artist: "Ayla Yang",
    license: "CC0",
    page: "https://commons.wikimedia.org/wiki/File:BC103_thermostat_front_view.png",
  },
  "Smart relay": {
    src: "/devices/smart-relay.jpg",
    artist: "Gregory Varnum",
    license: "CC BY-SA 4.0",
    page: "https://commons.wikimedia.org/wiki/File:Wemo_Mini_Smart_Plug_(3750).jpg",
  },
};
