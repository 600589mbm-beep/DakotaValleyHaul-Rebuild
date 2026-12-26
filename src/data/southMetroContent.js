// Editorial content for the six South Metro city hubs.
// Scenarios below describe how to prepare a pickup, not completed jobs or local demand statistics.
export const southMetroCities = ['eagan', 'apple-valley', 'burnsville', 'inver-grove-heights', 'farmington', 'lakeville'];
// Close neighbors linked beside the six hubs above.
export const nearbyCities = ['rosemount', 'savage', 'prior-lake', 'mendota-heights', 'west-st-paul', 'south-st-paul', 'hastings'];

export const southMetroContent = {
  eagan: {
    services: ['mattress-removal', 'furniture-removal', 'appliance-recycling', 'garage-cleanout', 'single-item-pickup', 'yard-debris'],
    heading: 'Plan a mattress, furniture or appliance pickup in Eagan',
    scenarios: [
      {
        title: 'Mattresses and box springs',
        text: 'Photograph each mattress and foundation separately, including size, condition and whether a frame is part of the load. If you live in a shared building around Cedar Grove, arrange a permitted outdoor staging area before asking for a pickup window.',
        service: 'mattress-removal',
        guide: 'mattress-disposal-eagan-dakota-county',
        guideLabel: 'Eagan mattress disposal options',
      },
      {
        title: 'Garage loads and bulky furniture',
        text: 'For a garage cleanup or replacement couch, mark the items that stay and show the entire approved load. Include a photo of the driveway and any narrow access or snowbanks so we can confirm a safe loading location.',
        service: 'garage-cleanout',
        guide: 'furniture-couch-disposal-dakota-county',
        guideLabel: 'Dakota County couch and furniture disposal',
      },
      {
        title: 'Old refrigerators and freezers',
        text: 'If appliance delivery or retailer haul-away leaves you with an extra unit, tell us the type and size. Have a qualified person disconnect it, remove contents safely and arrange staging before the confirmed pickup.',
        service: 'appliance-recycling',
        guide: 'refrigerator-freezer-dehumidifier-disposal-dakota-county',
        guideLabel: 'Refrigerator and freezer disposal guide',
      },
    ],
  },
  'apple-valley': {
    services: ['garage-cleanout', 'furniture-removal', 'appliance-recycling', 'single-item-pickup', 'mattress-removal', 'yard-debris'],
    heading: 'Clear garage clutter and bulky household items in Apple Valley',
    scenarios: [
      {
        title: 'Garage cleanouts before a move or seasonal change',
        text: 'Separate reusable furniture from broken items and keep paint, fuel and chemicals out of the pickup pile. Photograph each group and the open garage entrance. If your association has limits on driveway staging, share those before choosing a window.',
        service: 'garage-cleanout',
        guide: 'garage-cleanout-checklist',
        guideLabel: 'Garage cleanout checklist',
      },
      {
        title: 'Sofas, recliners and bedroom furniture',
        text: 'Tell us how many pieces you want removed and if a sectional separates into modules. In a townhouse or shared parking area, arrange a safe and permitted pickup point; the crew does not move furniture out of living areas.',
        service: 'furniture-removal',
        guide: 'furniture-couch-disposal-dakota-county',
        guideLabel: 'Furniture donation and disposal options',
      },
      {
        title: 'Appliance replacement and single-item pickup',
        text: 'Check whether your retailer includes haul-away. If not, send photos of the specific old appliances, their condition and their safe staging area. Arrange qualified disconnection before pickup.',
        service: 'appliance-recycling',
        guide: 'appliance-disposal-apple-valley-dakota-county',
        guideLabel: 'Apple Valley appliance disposal guide',
      },
    ],
  },
  burnsville: {
    services: ['appliance-recycling', 'single-item-pickup', 'furniture-removal', 'mattress-removal', 'garage-cleanout', 'estate-cleanout'],
    heading: 'Arrange bulky-item pickup or move-out hauling in Burnsville',
    scenarios: [
      {
        title: 'Washer, dryer or freezer removal',
        text: 'If you are replacing laundry appliances near Crystal Lake or elsewhere in Burnsville, identify exactly which machines need pickup. Send the model or a clear photo, arrange qualified disconnection and confirm the safe outdoor or garage staging point.',
        service: 'appliance-recycling',
        guide: 'refrigerator-freezer-dehumidifier-disposal-dakota-county',
        guideLabel: 'Disposal requirements for cooling appliances',
      },
      {
        title: 'One couch, mattress or large piece',
        text: 'Compare your regular trash hauler’s bulky-item option with a separate written pickup quote. For a sectional, bed or multiple items, photograph all components so the quote covers the complete load rather than just the largest piece.',
        service: 'single-item-pickup',
        guide: 'bulky-item-pickup-dakota-county',
        guideLabel: 'Compare Dakota County bulky-item pickup options',
      },
      {
        title: 'Staged move-out and downsizing items',
        text: 'If you are leaving an apartment or townhome, check loading rules with property management and arrange help to stage items safely at the approved pickup point. Send an all-items photo, the move-out deadline and truck parking details. A deadline does not guarantee availability.',
        service: 'estate-cleanout',
        guide: 'senior-junk-removal-downsizing-dakota-county',
        guideLabel: 'Downsizing and estate item preparation',
      },
    ],
  },
  "inver-grove-heights": {
    "services": [
      "single-item-pickup",
      "furniture-removal",
      "garage-cleanout",
      "mattress-removal",
      "appliance-recycling",
      "yard-debris"
    ],
    "heading": "Plan bulky-item and garage-staged pickup in Inver Grove Heights",
    "scenarios": [
      {
        "title": "Bagged trash and bulky chairs",
        "text": "List how many bags and bulky pieces need removal. Tell us if bags are especially heavy or contain materials that need separate handling. Send a photo of the authorized outdoor or garage staging area so the crew can review the load in advance.",
        "service": "single-item-pickup",
        "guide": "bulky-item-pickup-dakota-county",
        "guideLabel": "Dakota County bulky-item pickup options"
      },
      {
        "title": "Garage cleanouts near Cahill and North Inver Grove",
        "text": "Group only the items you want hauled and mark everything that stays. Keep a safe route from the approved staging point to the truck, and flag heavy tools or attached fixtures separately.",
        "service": "garage-cleanout",
        "guide": "garage-cleanout-checklist",
        "guideLabel": "Garage cleanout preparation checklist"
      },
      {
        "title": "Couches, chairs and bedroom furniture",
        "text": "Photograph each large piece and note whether it can be separated safely. Ask your building manager about shared driveway or parking area staging if applicable. The written quote covers the listed and accepted items.",
        "service": "furniture-removal",
        "guide": "furniture-couch-disposal-dakota-county",
        "guideLabel": "Furniture disposal and donation options"
      }
    ]
  },
  "farmington": {
    "services": [
      "furniture-removal",
      "mattress-removal",
      "electronics-removal",
      "yard-debris",
      "garage-cleanout",
      "single-item-pickup"
    ],
    "heading": "Prepare a Farmington move-out, mattress or yard-debris pickup",
    "scenarios": [
      {
        "title": "Move-out loads and old televisions",
        "text": "Before moving day, photograph every item in the approved pickup pile and list televisions and other electronics separately. Arrange an outdoor or accessible garage staging point and provide your deadline without assuming same-day availability.",
        "service": "electronics-removal",
        "guide": "electronics-tv-recycling-dakota-county",
        "guideLabel": "Dakota County television and electronics disposal"
      },
      {
        "title": "Couches, mattresses and extra project materials",
        "text": "List each mattress, bed foundation and furniture piece individually. If you add a carpet roll or other debris after requesting the quote, send an updated photo and request written confirmation of the changed load.",
        "service": "mattress-removal",
        "guide": "get-rid-of-mattress-minnesota",
        "guideLabel": "Minnesota mattress disposal options"
      },
      {
        "title": "Seasonal brush in Farmington",
        "text": "For brush staged near North Creek or elsewhere in Farmington, show the pile from more than one angle and include branch lengths. Keep treated lumber, soil and other materials separate so acceptance can be confirmed before pickup.",
        "service": "yard-debris",
        "guide": "yard-waste-disposal-dakota-county",
        "guideLabel": "Dakota County yard-waste disposal guide"
      }
    ]
  },
  "lakeville": {
    "services": [
      "mattress-removal",
      "appliance-recycling",
      "garage-cleanout",
      "furniture-removal",
      "single-item-pickup",
      "electronics-removal"
    ],
    "heading": "Arrange mattress, freezer and garage pickup in Lakeville",
    "scenarios": [
      {
        "title": "Mattress and box spring pickup",
        "text": "Tell us bed sizes, number of foundations and whether a frame is included. If you are staging a load on a Lakeville driveway, confirm that the pieces can be placed there safely and that the truck has access.",
        "service": "mattress-removal",
        "guide": "get-rid-of-mattress-minnesota",
        "guideLabel": "Mattress disposal alternatives in Minnesota"
      },
      {
        "title": "Old chest freezers and refrigerators",
        "text": "If a freezer stops working, remove contents safely and arrange qualified disconnection. Send a photo showing its size, type and accessible staging point before confirming a pickup. Do not assume that every drop-off facility accepts cooling appliances.",
        "service": "appliance-recycling",
        "guide": "refrigerator-freezer-dehumidifier-disposal-dakota-county",
        "guideLabel": "Freezer and refrigerator disposal requirements"
      },
      {
        "title": "Garage loads and household upgrades",
        "text": "For a cleanout near Antlers Park or Orchard Lake, separate accepted freestanding furniture and boxes from shelving or tools you are keeping. Show the whole load and note any unusually heavy pieces or narrow driveway access.",
        "service": "garage-cleanout",
        "guide": "garage-cleanout-checklist",
        "guideLabel": "Garage cleanout checklist"
      }
    ]
  },
};

export function citiesForGuide(guideSlug) {
  return southMetroCities.filter(city => southMetroContent[city].scenarios.some(scenario => scenario.guide === guideSlug));
}

// Anonymized local records checked against the business's Google Voice
// conversations from 2026 only. Never publish the underlying private messages,
// names, addresses, images, payment information or identifying source URLs.
// The status describes the evidence available, not an inferred disposal outcome.
export const localJobRecords = {
  eagan: [
    {
      month: 'October 2026',
      status: 'Pickup visit documented',
      title: 'Furniture and mattress pickup',
      summary: 'A customer arranged pickup of three chairs, a mattress and a bed frame from a building-approved outdoor staging area. The messages document the driver visit and the customer confirmed that the original pieces were staged outside. The conversation also distinguishes additional items from the agreed load.',
      takeaway: 'Arrange building approval and staging help before your pickup window, and tell us if the item list changes.',
      service: 'furniture-removal',
    },
    {
      month: "July 2026",
      status: "Pickup photos and reported payment documented",
      title: "Driveway queen mattress pickup",
      summary: "A customer arranged pickup of a queen mattress staged in the driveway. The conversation includes two photos sent by the business on the pickup morning, the customer's reported payment and a message thanking the crew for taking care of the job.",
      takeaway: "Have the mattress at the agreed safe staging point and include its size when requesting a quote.",
      service: "mattress-removal",
    },
    {
      month: "August 2026",
      status: "Confirmed booking documented",
      title: "Garage furniture and miscellaneous items booking",
      summary: "The customer consolidated dressers, a filing cabinet, a radio cabinet, a small ladder, a door screen, a grill and some unused building materials in a garage. The parties agreed to the load and a next-morning appointment. Completion is not recorded.",
      takeaway: "List furniture and building materials separately so the crew can confirm what can be accepted in the written quote.",
      service: "garage-cleanout",
    },
    {
      month: "August 2026",
      status: "Confirmed booking documented",
      title: "Queen mattress and box spring booking",
      summary: "A customer sent photos of a queen mattress and box spring and accepted the proposed next-day pickup. The customer requested a text on arrival. Completion is not recorded.",
      takeaway: "Photograph both the mattress and its foundation, and agree on a safe staging point before pickup.",
      service: "mattress-removal",
    },
    {
      month: "September 2026",
      status: "Accepted dispatch documented",
      title: "Parking-lot branch and evergreen debris booking",
      summary: "A customer sent photos of four separate piles of evergreen and small tree branches at a commercial parking lot. The customer accepted the proposed dispatch after discussing the quote and payment arrangements. Completion is not recorded.",
      takeaway: "Send photos of each pile and make sure the truck can safely access the agreed staging area.",
      service: "yard-debris",
    },
  ],
  'apple-valley': [
    {
      month: 'July 2026',
      status: 'Payment and post-service follow-up documented',
      title: 'Staged mixed-item pickup',
      summary: 'A household arranged a photo-quoted pickup and added an adult bicycle to the load. The customer confirmed payment, the team sent a route update, and the conversation records a post-service follow-up that afternoon.',
      takeaway: 'Include all add-on items in your photo quote and confirm the safe staging location with us.',
      service: 'junk-pickup',
    },
    {
      month: "May 2026",
      status: "Completion and reported payment documented",
      title: "Staged move-out junk pickup",
      summary: "A customer moving out arranged removal of additional items left outdoors before the property changed hands. The customer reported payment and the business subsequently confirmed the crew had finished the same evening.",
      takeaway: "Separate items that stay from the removal pile, show the full load and share your move-out deadline before booking.",
      service: "junk-pickup",
    },
    {
      month: "June 2026",
      status: "Confirmed booking documented",
      title: "Storage-unit furniture and mattress booking",
      summary: "A customer requested removal of a king mattress and box springs, a couch, an entertainment center, wooden chairs and a futon from a storage-unit load. The pickup date was agreed and a driver contact was arranged. Completion is not recorded.",
      takeaway: "Keep items that stay clearly separate, and arrange an authorized safe staging point before the pickup.",
      service: "junk-pickup",
    },
    {
      month: "August 2026",
      status: "Accepted dispatch documented",
      title: "Staged porch-step debris booking",
      summary: "A customer sent a photo of removed porch-step wood, including painted and treated pieces, and sprinkler tubing. The business confirmed the proposed outdoor loading location and the customer supplied the address for dispatch. Completion is not recorded.",
      takeaway: "Identify treated wood, mixed debris and distance from the curb so the business can confirm acceptance and safe loading.",
      service: "junk-pickup",
    },
    {
      month: "September 2026",
      status: "Confirmed booking documented",
      title: "Refrigerator and double oven booking",
      summary: "A customer arranged pickup of a French-door refrigerator and double oven staged in an accessible garage. The parties agreed to the written quote and an evening pickup window. Completion is not recorded.",
      takeaway: "Send photos of each appliance, arrange qualified disconnection and confirm safe garage or outdoor access.",
      service: "appliance-recycling",
    },
    {
      month: "October 2026",
      status: "Booking and reported payment documented",
      title: "Queen mattress driveway pickup booking",
      summary: "A customer arranged an outdoor driveway pickup for a queen mattress initially stored in the garage. The conversation documents the appointment and the customer's reported payment. Completion is not recorded.",
      takeaway: "Confirm that the item can be safely staged outdoors at the agreed time and include any access constraints.",
      service: "mattress-removal",
    },
  ],
  burnsville: [
    {
      month: 'July 2026',
      status: 'Post-service follow-up documented',
      title: 'Bundled junk hauling',
      summary: 'A customer sent photos of material that included bundles along the side of the home. The team confirmed a pickup appointment and driveway access was arranged. A follow-up from the business thanked the customer for the service the next day.',
      takeaway: 'Show the full load, separate unusual materials and keep a safe loading area available.',
      service: 'junk-pickup',
    },
    {
      month: 'September 2026',
      status: 'Crew arrival documented',
      title: 'Three-item junk pickup',
      summary: 'The customer sent photos of three items for removal and accepted a written quote. The message exchange records the team arriving at the pickup location and coordinating payment with the customer. The record does not include a separate after-pickup item list.',
      takeaway: 'Send clear photos of every item and confirm the loading point before booking.',
      service: 'junk-pickup',
    },
    {
      month: "May 2026",
      status: "Confirmed booking documented",
      title: "Queen mattress pickup booking",
      summary: "A customer accepted the written quote for a queen mattress and agreed to a pickup the following morning. The business discussed payment and outdoor or garage staging. Completion is not recorded.",
      takeaway: "Include mattress size and a safe staging location in your written photo-quote request.",
      service: "mattress-removal",
    },
  ],
  "inver-grove-heights": [
    {
      "month": "December 2026",
      "status": "Accepted dispatch documented",
      "title": "Bagged trash and gaming chair booking",
      "summary": "A customer requested removal of four large heavy trash bags and a gaming chair, sent photos and accepted the written quote. The business later notified the customer that the driver was on the way. Completion is not recorded.",
      "takeaway": "Show both the bags and the chair, identify any unusually heavy items, and confirm the agreed loading point.",
      "service": "junk-pickup"
    }
  ],
  "farmington": [
    {
      "month": "July 2026",
      "status": "Post-service follow-up documented",
      "title": "Move-out junk and television pickup",
      "summary": "A customer moving out sent a photo and listed a television in addition to the junk load. The customer accepted the proposed pickup, the business provided a crew timing update and sent a post-service follow-up that afternoon.",
      "takeaway": "Include electronics in the inventory and share the move-out deadline and authorized staging location before booking.",
      "service": "electronics-removal"
    },
    {
      "month": "September 2026",
      "status": "Accepted dispatch documented",
      "title": "Couch, twin mattresses and carpet roll booking",
      "summary": "A customer agreed to a next-morning pickup for a couch and two twin mattresses. The customer asked to add a carpet roll and the business confirmed the addition and notified them that the driver was en route. Completion is not recorded.",
      "takeaway": "Send a new photo and ask for an updated written quote if the approved load changes.",
      "service": "mattress-removal"
    }
  ],
  "lakeville": [
    {
      "month": "June 2026",
      "status": "Customer-confirmed mattress pickup documented",
      "title": "Driveway mattress pickup",
      "summary": "A customer arranged driveway staging for a queen mattress and box spring and the business confirmed the planned pickup. In a later follow-up, the customer confirmed that the business had picked up a mattress. The record does not separately establish the final list of removed pieces or the disposal destination.",
      "takeaway": "Confirm each piece to be collected and check that the pickup location and item sizes match the quote.",
      "service": "mattress-removal"
    },
    {
      "month": "August 2026",
      "status": "Confirmed booking documented",
      "title": "Nonworking chest freezer booking",
      "summary": "A customer sent a photo of a small chest freezer that no longer worked and accepted an evening pickup appointment. Completion is not recorded.",
      "takeaway": "Identify the appliance and its condition, arrange qualified disconnection and confirm an accessible staging point.",
      "service": "appliance-recycling"
    },
    {
      "month": "September 2026",
      "status": "Confirmed booking documented",
      "title": "Staged queen and full-size bed items",
      "summary": "A customer requested the removal of queen and full-size bed items, accepted the proposed appointment and later confirmed the items were staged on the driveway. Completion is not recorded.",
      "takeaway": "List mattresses, bases and frames separately, and prepare the safe loading point before your scheduled window.",
      "service": "mattress-removal"
    }
  ],
};
