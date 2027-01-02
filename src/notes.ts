// Keys are catalogue display names. Each source supports the note for that
// particular star or component of a multiple system.
export const notes = new Map<string, { text: string, source: string, url: string }>([
  ['Sun', {
    text: 'The Sun spins faster at its equator than at its poles. One turn takes about 25 Earth days at the equator and 36 days near the poles.',
    source: 'NASA',
    url: 'https://science.nasa.gov/sun/facts/',
  }],
  ['Sirius', {
    text: 'Sirius outshines every other star in Earth’s night sky. Its glare can hide a tiny companion, the white dwarf Sirius B.',
    source: 'NASA',
    url: 'https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/',
  }],
  ['Sirius B', {
    text: 'Sirius B packs roughly the mass of the Sun into a sphere smaller than Earth. Astronomers measured its mass by studying how its gravity shifts the color of escaping light.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/measuring-a-white-dwarf-star/',
  }],
  ['Proxima Centauri', {
    text: 'The Sun’s closest stellar neighbor belongs to a family of three stars. Proxima takes more than half a million years to circle the other two.',
    source: 'NASA',
    url: 'https://science.nasa.gov/exoplanets/other-stars-other-worlds/our-nearest-celestial-neighbor-an-exotic-3-star-system/',
  }],
  ['Rigil Kentaurus', {
    text: 'Rigil Kentaurus and Toliman circle each other once every 80 years. At their closest, the two stars are about 11 times as far apart as Earth and the Sun.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/hubbles-best-image-of-alpha-centauri-a-and-b/',
  }],
  ['Toliman', {
    text: 'Toliman, also called Alpha Centauri B, is a little cooler than the Sun. It has about 90% of the Sun’s mass, while its partner Alpha Centauri A has about 110%.',
    source: 'NASA',
    url: 'https://science.nasa.gov/svs/alpha-centauri-stellar-system/',
  }],
  ['Vega', {
    text: 'Vega’s remarkably smooth disk of dust spans 100 billion miles. Near its outer edge, Hubble can see light reflecting off grains as fine as smoke.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/',
  }],
  ['Betelgeuse', {
    text: 'In late 2019, Betelgeuse faded enough for people to notice with the naked eye. Astronomers traced the dimming to dust that formed as gas from the star cooled.',
    source: 'ESO',
    url: 'https://www.eso.org/public/news/eso2109/',
  }],
  ['Polaris', {
    text: 'Earth’s axis points almost straight at Polaris. Watch the northern sky for a few hours and the other stars seem to circle this nearly fixed point.',
    source: 'NASA',
    url: 'https://science.nasa.gov/solar-system/what-is-the-north-star-and-how-do-you-find-it/',
  }],
  ['Procyon', {
    text: 'Procyon and its faint companion take nearly 41 years to orbit each other. Astronomers mapped their paths by combining Hubble images with observations dating back to the 1800s.',
    source: 'Bond et al.',
    url: 'https://arxiv.org/abs/1510.00485',
  }],
  ['Procyon B', {
    text: 'Procyon B has about 60% of the Sun’s mass today. Astronomers estimate that the star it came from began life with roughly twice the Sun’s mass.',
    source: 'Bond et al.',
    url: 'https://arxiv.org/abs/1510.00485',
  }],
  ['Alhena', {
    text: 'Alhena marks the left foot of the twin Pollux in Gemini. In 1991, astronomers watched it disappear behind an asteroid and used the event to measure the asteroid’s width.',
    source: 'BBC Sky at Night',
    url: 'https://www.skyatnightmagazine.com/advice/alhena-gamma-geminorum',
  }],
  ['Rigel', {
    text: 'Rigel lights up the Witch Head Nebula. Dust in this vast cloud reflects the star’s blue light, revealing a crooked face in profile.',
    source: 'NASA',
    url: 'https://science.nasa.gov/image-article/apod-2008-october-31-a-witch-by-starlight/',
  }],
  ['TRAPPIST-1', {
    text: 'All seven known planets around TRAPPIST-1 could fit inside Mercury’s orbit. A year on the innermost planet lasts just a day and a half on Earth.',
    source: 'NASA',
    url: 'https://science.nasa.gov/universe/exoplanets/webb-measures-the-temperature-of-a-trappist-1-exoplanet/',
  }],
  ["Teegarden's Star", {
    text: 'A planet called Teegarden’s Star b circles this star in just under five Earth days. Astronomers detected it by measuring the star’s slight motion toward and away from us.',
    source: 'NASA',
    url: 'https://science.nasa.gov/exoplanet-catalog/teegardens-star-b/',
  }],
  ["Barnard's Star", {
    text: 'Barnard’s Star shifts across our sky faster than any other known star. In about 180 years, it moves the apparent width of the full Moon.',
    source: 'ESA',
    url: 'https://www.esa.int/articles/about-us/directorates/science/gaia/proper-motion',
  }],
  ["Tabby's Star", {
    text: 'When Tabby’s Star slowly fades, it loses more ultraviolet light than infrared light. That pattern suggests dust is blocking some of the starlight on its way to Earth.',
    source: 'NASA',
    url: 'https://science.nasa.gov/photojournal/tabbys-star-illustration/',
  }],
  ['S2', {
    text: 'S2 circles the black hole at the heart of the Milky Way every 16 years. Its orbit turns a little each time, tracing a flower shape over many trips.',
    source: 'ESO',
    url: 'https://www.eso.org/public/news/eso2006/',
  }],
  ['Crab Pulsar', {
    text: 'In 1054, skywatchers recorded the explosion that created the Crab Nebula. The star’s surviving core still spins about 30 times a second.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/the-crab-nebula/',
  }],
  ['Pistol Star', {
    text: 'The Pistol Star takes its name from the shape of the nebula it lights up. It belongs to the Quintuplet Cluster, where thick dust hides much of the starlight from view.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/hubble-uncovering-the-secrets-of-the-quintuplet-cluster/',
  }],
  ['Geminga', {
    text: 'If our eyes could see gamma rays, the halo around this pulsar would stretch across more of the sky than the Big Dipper.',
    source: 'NASA',
    url: 'https://science.nasa.gov/svs/nasas-fermi-finds-vast-halo-around-nearby-pulsar-2/',
  }],
  ['UY Scuti', {
    text: 'UY Scuti brightens and fades as it pulsates. Even at its brightest, this enormous star is too faint to see with the naked eye.',
    source: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/UY_Scuti',
  }],
  ['VY Canis Majoris', {
    text: 'Hubble spotted knots of material that VY Canis Majoris hurled into space. Many date back to times when the star faded to a sixth of its usual brightness.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/hubble-solves-mystery-of-monster-stars-dimming/',
  }],
  ['Eta Carinae', {
    text: 'In the 1840s, an eruption in this two-star system sent material flying in opposite directions. Hubble captured the two enormous bubbles that formed around the stars.',
    source: 'NASA',
    url: 'https://science.nasa.gov/image-detail/stsci-h-p1918a-f-2000x2000-1/',
  }],
  ['Lich', {
    text: 'Three planets with ghostly names orbit this pulsar. Poltergeist, Phobetor and Draugr all face a steady stream of radiation from their star.',
    source: 'NASA',
    url: 'https://science.nasa.gov/exoplanet-catalog/psr-b125712-b/',
  }],
  ['Methuselah Star', {
    text: 'This star contains unusually little iron. The scarcity of heavy elements helped astronomers recognize that it formed early in the history of the universe.',
    source: 'NASA',
    url: 'https://science.nasa.gov/missions/hubble/hubble-finds-birth-certificate-of-oldest-known-star/',
  }],
])
