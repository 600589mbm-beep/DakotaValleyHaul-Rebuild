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

// These are company-wide, customer-reported work examples. The actual cities
// and dates were not provided in the verified review file. Never describe these
// as Eagan, Apple Valley or Burnsville jobs or associate them with gallery photos.
// Verify that the underlying review still exists before displaying a summary.
export const reviewJobExamples = [
  {
    author: 'Bryan_Mark Nielsen',
    match: /garage full of junk/i,
    title: 'Garage junk pickup',
    summary: 'A customer reported that a garage full of junk was removed and found the service an affordable alternative to hauling it themselves.',
    service: 'garage-cleanout',
  },
  {
    author: 'Maggie Hoppe',
    match: /deep freezer/i,
    title: 'Deep freezer pickup',
    summary: 'A customer reported that Dakota Valley picked up an unwanted deep freezer and highlighted the clear communication.',
    service: 'appliance-recycling',
  },
];

export function verifiedReviewExamples(data) {
  if (data.source !== 'verified-third-party') return [];
  return reviewJobExamples.filter(example => data.reviews?.some(review =>
    review.platform === 'google' && review.author === example.author && example.match.test(review.text || '')
  ));
}
