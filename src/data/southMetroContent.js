// Editorial content for the three South Metro city hubs.
// Scenarios below describe how to prepare a pickup, not completed jobs or local demand statistics.
export const southMetroCities = ['eagan', 'apple-valley', 'burnsville'];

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
  ],
};
