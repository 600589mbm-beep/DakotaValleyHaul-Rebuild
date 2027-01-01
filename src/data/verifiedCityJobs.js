// City-specific, documented jobs. Use only publication-authorized imagery;
// do not include private customer details, payment details or source identifiers.
export const verifiedCityJobs = {
  eagan: [
    {
      id: 'eagan-snow-thrower-january-2027',
      month: 'January 2027',
      title: 'Tractor snow thrower and bicycle removal in Eagan',
      summary: 'For this Eagan garage pickup, the requested items were a detached 42-inch tractor snow thrower and a bicycle. The crew confirmed completion of the pickup. The job photo shows the snow thrower loaded in the vehicle; it is not a photograph of the cleared garage.',
      takeaway: 'When requesting a quote for heavy garage equipment, send photos of the items, their approximate size and the accessible route to the loading area.',
      photos: [
        {
          src: '/photos/jobs/eagan-snow-thrower-loaded-jan-2027.webp',
          width: 900,
          height: 1200,
          desc: 'Tractor snow thrower attachment loaded in a pickup truck after an Eagan garage pickup',
          caption: 'After loading — January 2027, Eagan, MN. Actual crew-supplied job photo.',
          illustration: false,
        },
      ],
    },
  ],
};
export const verifiedPhotosForCity = slug => (verifiedCityJobs[slug] || []).flatMap(job => job.photos);
