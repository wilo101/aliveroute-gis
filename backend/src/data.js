'use strict';
/**
 * Seed data for AliveRoute, extracted faithfully from the original
 * single-file frontend (site/index.html) so API and offline demo agree.
 *
 * Vector model (Heywood et al., Ch. 2-3):
 *   places  = point entities (with a "safe" attribute for safe places)
 *   streets = line entities joining two places, carrying risk attributes
 * Risk attributes are DEMO data for the prototype, each reclassified to a
 * common 0 (safe) .. 10 (dangerous) scale (Ch. 6, reclassification):
 *   heat, dark (darkness), acc (accidents), flood,
 *   empty (deserted street), access (inaccessibility).
 */
const PLACES = [
  {
    "id": "must",
    "name": "MUST Main Gate",
    "lat": 29.9765,
    "lng": 30.944,
    "safe": "university"
  },
  {
    "id": "square",
    "name": "University Square",
    "lat": 29.9782,
    "lng": 30.9472
  },
  {
    "id": "market",
    "name": "Central Market",
    "lat": 29.9762,
    "lng": 30.9502
  },
  {
    "id": "hosary",
    "name": "Al-Hosary Mosque",
    "lat": 29.9736,
    "lng": 30.9486,
    "safe": "landmark"
  },
  {
    "id": "bus",
    "name": "Bus Station",
    "lat": 29.9714,
    "lng": 30.9452
  },
  {
    "id": "library",
    "name": "Library Street",
    "lat": 29.9796,
    "lng": 30.9446
  },
  {
    "id": "park",
    "name": "Shaded Park",
    "lat": 29.9806,
    "lng": 30.9482,
    "safe": "park"
  },
  {
    "id": "hospital",
    "name": "General Hospital",
    "lat": 29.9812,
    "lng": 30.9516,
    "safe": "hospital"
  },
  {
    "id": "school",
    "name": "School Zone",
    "lat": 29.9746,
    "lng": 30.9522
  },
  {
    "id": "north",
    "name": "North Housing",
    "lat": 29.9826,
    "lng": 30.9462
  },
  {
    "id": "alley",
    "name": "Old Alley",
    "lat": 29.9751,
    "lng": 30.9466
  },
  {
    "id": "underpass",
    "name": "Flood Underpass",
    "lat": 29.9726,
    "lng": 30.9496
  },
  {
    "id": "mall",
    "name": "City Mall",
    "lat": 29.9701,
    "lng": 30.9512
  },
  {
    "id": "police",
    "name": "Police Point",
    "lat": 29.9786,
    "lng": 30.9526,
    "safe": "police"
  },
  {
    "id": "garden",
    "name": "Garden District",
    "lat": 29.9831,
    "lng": 30.9502
  },
  {
    "id": "south",
    "name": "South Housing",
    "lat": 29.9696,
    "lng": 30.9466
  },
  {
    "id": "pharmacy",
    "name": "Pharmacy Corner",
    "lat": 29.9771,
    "lng": 30.9416,
    "safe": "pharmacy"
  },
  {
    "id": "west",
    "name": "West Gate",
    "lat": 29.9731,
    "lng": 30.9411
  }
];

const STREETS = [
  {
    "id": "e0",
    "a": "must",
    "b": "square",
    "name": "University Avenue",
    "risk": {
      "heat": 10,
      "dark": 2,
      "acc": 9,
      "flood": 4,
      "empty": 1,
      "access": 6
    }
  },
  {
    "id": "e1",
    "a": "square",
    "b": "market",
    "name": "Market Road",
    "risk": {
      "heat": 9,
      "dark": 3,
      "acc": 10,
      "flood": 5,
      "empty": 1,
      "access": 7
    }
  },
  {
    "id": "e2",
    "a": "market",
    "b": "school",
    "name": "School Shortcut",
    "risk": {
      "heat": 7,
      "dark": 8,
      "acc": 7,
      "flood": 6,
      "empty": 8,
      "access": 7
    }
  },
  {
    "id": "e3",
    "a": "must",
    "b": "alley",
    "name": "Old Alley Cut",
    "risk": {
      "heat": 7,
      "dark": 10,
      "acc": 6,
      "flood": 6,
      "empty": 10,
      "access": 9
    }
  },
  {
    "id": "e4",
    "a": "alley",
    "b": "hosary",
    "name": "Mosque Lane",
    "risk": {
      "heat": 6,
      "dark": 8,
      "acc": 5,
      "flood": 5,
      "empty": 7,
      "access": 7
    }
  },
  {
    "id": "e5",
    "a": "hosary",
    "b": "school",
    "name": "Hosary Street",
    "risk": {
      "heat": 6,
      "dark": 4,
      "acc": 4,
      "flood": 3,
      "empty": 3,
      "access": 3
    }
  },
  {
    "id": "e6",
    "a": "must",
    "b": "library",
    "name": "Library Walk",
    "risk": {
      "heat": 3,
      "dark": 7,
      "acc": 2,
      "flood": 2,
      "empty": 6,
      "access": 2
    }
  },
  {
    "id": "e7",
    "a": "library",
    "b": "park",
    "name": "Park Promenade",
    "risk": {
      "heat": 2,
      "dark": 9,
      "acc": 1,
      "flood": 1,
      "empty": 9,
      "access": 1
    }
  },
  {
    "id": "e8",
    "a": "park",
    "b": "hospital",
    "name": "Hospital Road",
    "risk": {
      "heat": 3,
      "dark": 6,
      "acc": 3,
      "flood": 2,
      "empty": 5,
      "access": 1
    }
  },
  {
    "id": "e9",
    "a": "hospital",
    "b": "police",
    "name": "Police Avenue",
    "risk": {
      "heat": 4,
      "dark": 1,
      "acc": 3,
      "flood": 2,
      "empty": 1,
      "access": 2
    }
  },
  {
    "id": "e10",
    "a": "police",
    "b": "school",
    "name": "School Avenue",
    "risk": {
      "heat": 4,
      "dark": 2,
      "acc": 4,
      "flood": 3,
      "empty": 2,
      "access": 2
    }
  },
  {
    "id": "e11",
    "a": "library",
    "b": "north",
    "name": "North Boulevard",
    "risk": {
      "heat": 4,
      "dark": 3,
      "acc": 3,
      "flood": 2,
      "empty": 4,
      "access": 2
    }
  },
  {
    "id": "e12",
    "a": "north",
    "b": "garden",
    "name": "Garden Boulevard",
    "risk": {
      "heat": 3,
      "dark": 3,
      "acc": 2,
      "flood": 1,
      "empty": 4,
      "access": 1
    }
  },
  {
    "id": "e13",
    "a": "garden",
    "b": "hospital",
    "name": "Garden Link",
    "risk": {
      "heat": 3,
      "dark": 2,
      "acc": 2,
      "flood": 2,
      "empty": 3,
      "access": 1
    }
  },
  {
    "id": "e14",
    "a": "square",
    "b": "park",
    "name": "Square Link",
    "risk": {
      "heat": 6,
      "dark": 5,
      "acc": 5,
      "flood": 3,
      "empty": 4,
      "access": 4
    }
  },
  {
    "id": "e15",
    "a": "square",
    "b": "hosary",
    "name": "Square Descent",
    "risk": {
      "heat": 6,
      "dark": 6,
      "acc": 6,
      "flood": 4,
      "empty": 5,
      "access": 5
    }
  },
  {
    "id": "e16",
    "a": "market",
    "b": "police",
    "name": "Market North Road",
    "risk": {
      "heat": 7,
      "dark": 2,
      "acc": 6,
      "flood": 3,
      "empty": 1,
      "access": 4
    }
  },
  {
    "id": "e17",
    "a": "hosary",
    "b": "underpass",
    "name": "Underpass Road",
    "risk": {
      "heat": 4,
      "dark": 4,
      "acc": 3,
      "flood": 7,
      "empty": 3,
      "access": 4
    }
  },
  {
    "id": "e18",
    "a": "underpass",
    "b": "mall",
    "name": "Mall Underpass Exit",
    "risk": {
      "heat": 4,
      "dark": 4,
      "acc": 3,
      "flood": 7,
      "empty": 3,
      "access": 4
    }
  },
  {
    "id": "e19",
    "a": "school",
    "b": "mall",
    "name": "Mall Street",
    "risk": {
      "heat": 5,
      "dark": 4,
      "acc": 4,
      "flood": 3,
      "empty": 3,
      "access": 3
    }
  },
  {
    "id": "e20",
    "a": "hosary",
    "b": "bus",
    "name": "Station Road",
    "risk": {
      "heat": 6,
      "dark": 6,
      "acc": 7,
      "flood": 4,
      "empty": 5,
      "access": 5
    }
  },
  {
    "id": "e21",
    "a": "bus",
    "b": "south",
    "name": "South Road",
    "risk": {
      "heat": 5,
      "dark": 7,
      "acc": 4,
      "flood": 5,
      "empty": 7,
      "access": 6
    }
  },
  {
    "id": "e22",
    "a": "south",
    "b": "mall",
    "name": "South Mall Link",
    "risk": {
      "heat": 4,
      "dark": 6,
      "acc": 4,
      "flood": 6,
      "empty": 6,
      "access": 5
    }
  },
  {
    "id": "e23",
    "a": "must",
    "b": "pharmacy",
    "name": "Pharmacy Street",
    "risk": {
      "heat": 4,
      "dark": 3,
      "acc": 3,
      "flood": 2,
      "empty": 3,
      "access": 2
    }
  },
  {
    "id": "e24",
    "a": "pharmacy",
    "b": "west",
    "name": "West Road",
    "risk": {
      "heat": 5,
      "dark": 6,
      "acc": 4,
      "flood": 3,
      "empty": 7,
      "access": 4
    }
  },
  {
    "id": "e25",
    "a": "west",
    "b": "bus",
    "name": "West Station Link",
    "risk": {
      "heat": 5,
      "dark": 7,
      "acc": 5,
      "flood": 4,
      "empty": 8,
      "access": 6
    }
  },
  {
    "id": "e26",
    "a": "west",
    "b": "alley",
    "name": "West Alley",
    "risk": {
      "heat": 4,
      "dark": 9,
      "acc": 3,
      "flood": 5,
      "empty": 9,
      "access": 9
    }
  },
  {
    "id": "e27",
    "a": "alley",
    "b": "square",
    "name": "Alley Rise",
    "risk": {
      "heat": 5,
      "dark": 8,
      "acc": 4,
      "flood": 4,
      "empty": 8,
      "access": 8
    }
  },
  {
    "id": "e28",
    "a": "market",
    "b": "underpass",
    "name": "Market Drain Road",
    "risk": {
      "heat": 6,
      "dark": 6,
      "acc": 5,
      "flood": 8,
      "empty": 6,
      "access": 6
    }
  },
  {
    "id": "e29",
    "a": "north",
    "b": "park",
    "name": "North Park Path",
    "risk": {
      "heat": 2,
      "dark": 9,
      "acc": 1,
      "flood": 1,
      "empty": 8,
      "access": 1
    }
  }
];

/** Traveller profiles: walking speed (km/h) + factor weights for the
 *  index model (Ch. 7, weighted linear summation). */
const PROFILES = {
  "student": {
    "label": "Student · midday",
    "speed": 4.8,
    "w": {
      "heat": 3.2,
      "dark": 0.4,
      "acc": 1.6,
      "flood": 2.2,
      "empty": 0.4,
      "access": 0.4
    }
  },
  "woman": {
    "label": "Woman · at night",
    "speed": 4.6,
    "w": {
      "heat": 0.4,
      "dark": 4.2,
      "acc": 2,
      "flood": 1,
      "empty": 3.4,
      "access": 0.4
    }
  },
  "elderly": {
    "label": "Elderly",
    "speed": 3,
    "w": {
      "heat": 3.6,
      "dark": 1.4,
      "acc": 2.6,
      "flood": 2,
      "empty": 0.6,
      "access": 3
    }
  },
  "wheelchair": {
    "label": "Wheelchair user",
    "speed": 3.6,
    "w": {
      "heat": 1,
      "dark": 1,
      "acc": 2,
      "flood": 2.6,
      "empty": 0.8,
      "access": 6
    }
  }
};

const FACTOR_LABELS = {
  "heat": "extreme heat / no shade",
  "dark": "darkness / poor lighting",
  "acc": "accident hotspot",
  "flood": "flood risk",
  "empty": "deserted street",
  "access": "poor accessibility"
};

const FACTORS = Object.keys(FACTOR_LABELS);

module.exports = { PLACES, STREETS, PROFILES, FACTOR_LABELS, FACTORS };
