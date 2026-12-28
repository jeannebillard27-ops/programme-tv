// Affichées par défaut : les chaînes numérotées (1 à 26, puis RTL9 en 29). Les autres s'activent dans l'onglet Chaînes.
// [identifiant dans la source, nom, canal TNT, site officiel, nom du site]
const tnt = [
  ["TF1.fr", "TF1", 1, "https://www.tf1.fr", "TF1+"], ["France2.fr", "France 2", 2, "https://www.france.tv/france-2/", "france.tv"],
  ["France3.fr", "France 3", 3, "https://www.france.tv/france-3/", "france.tv"], ["France4.fr", "France 4", 4, "https://www.france.tv/france-4/", "france.tv"],
  ["France5.fr", "France 5", 5, "https://www.france.tv/france-5/", "france.tv"], ["M6.fr", "M6", 6, "https://www.m6.fr", "M6+"],
  ["Arte.fr", "Arte", 7, "https://www.arte.tv/fr/", "arte.tv"], ["LaChaineParlementaire.fr", "LCP / Public Sénat", 8, "https://lcp.fr", "LCP"],
  ["W9.fr", "W9", 9, "https://www.m6.fr", "M6+"], ["TMC.fr", "TMC", 10, "https://www.tf1.fr", "TF1+"], ["NT1.fr", "TFX", 11, "https://www.tf1.fr", "TF1+"],
  ["Gulli.fr", "Gulli", 12, "https://www.m6.fr", "M6+"], ["BFMTV.fr", "BFMTV", 13, "https://www.bfmtv.com", "BFMTV"], ["CNews.fr", "CNEWS", 14, "https://www.cnews.fr", "CNEWS"],
  ["LCI.fr", "LCI", 15, "https://www.tf1.fr", "TF1+"], ["FranceInfo.fr", "franceinfo", 16, "https://www.franceinfo.fr", "franceinfo"],
  ["CStar.fr", "CSTAR", 17, "https://www.canalplus.com", "Canal+"], ["T18.fr", "T18", 18], ["NOVO19.fr", "NOVO19", 19],
  ["TF1SeriesFilms.fr", "TF1 Séries Films", 20, "https://www.tf1.fr", "TF1+"], ["LEquipe21.fr", "L'Équipe", 21, "https://www.lequipe.fr/tv/", "L'Équipe"],
  ["6ter.fr", "6ter", 22, "https://www.m6.fr", "M6+"], ["Numero23.fr", "RMC Story", 23, "https://www.rmcbfmplay.com", "RMC BFM Play"],
  ["RMCDecouverte.fr", "RMC Découverte", 24, "https://www.rmcbfmplay.com", "RMC BFM Play"], ["Cherie25.fr", "RMC Life", 25, "https://www.rmcbfmplay.com", "RMC BFM Play"],
  ["ParisPremiere.fr", "Paris Première", 26, "https://www.m6.fr", "M6+"],
  ["RTL9.fr", "RTL9", 29], ["CanalPlus.fr", "Canal+", null, "https://www.canalplus.com", "Canal+"],
];
const others = "CanalPlusCinema.fr=Canal+ Cinéma|CanalPlusSeries.fr=Canal+ Séries|CanalPlusSport.fr=Canal+ Sport|CanalPlusDocs.fr=Canal+ Docs|CinePlusFrisson.fr=Ciné+ Frisson|CinePlusEmotion.fr=Ciné+ Émotion|CinePlusFamiz.fr=Ciné+ Family|CinePlusClassic.fr=Ciné+ Classic|Teva.fr=Téva|TvBreizh.fr=TV Breizh|AB1.fr=AB1|TV5Monde.fr=TV5Monde|France24.fr=France 24|Euronews.fr=Euronews|BFMBusiness.fr=BFM Business|13eRue.fr=13ème Rue|Syfy.fr=Syfy|serieclub.fr=Série Club|WarnerTV.fr=Warner TV|ComediePlus.fr=Comédie+|PolarPlus.fr=Polar+|TCM.fr=TCM Cinéma|PlanetePlus.fr=Planète+|NationalGeographic.fr=National Geographic|DiscoveryChannel.fr=Discovery Channel|UshuaiaTV.fr=Ushuaïa TV|Histoire.fr=Histoire TV|TouteHistoire.fr=Toute l'Histoire|ScienceEtVieTV.fr=Science & Vie TV|DisneyChannel.fr=Disney Channel|CanalJ.fr=Canal J|TIJI.fr=Tiji|Nickelodeon.fr=Nickelodeon|CartoonNetwork.fr=Cartoon Network|Eurosport1.fr=Eurosport 1|Eurosport2.fr=Eurosport 2|beINSPORTS1.fr=beIN Sports 1|beINSPORTS2.fr=beIN Sports 2|beINSPORTS3.fr=beIN Sports 3|Ligue1Plus.fr=Ligue 1+|RMCSport1.fr=RMC Sport 1|MTV.fr=MTV|M6Music.fr=M6 Music|Mezzo.fr=Mezzo|KTO.fr=KTO"
  .split("|").map((x) => x.split("="));
export const channels = [
  ...tnt.map(([id, name, number, url, site]) => ({ id, name, number: number ?? null, url: url ?? null, site: site ?? null, base: number != null })),
  ...others.map(([id, name]) => ({ id, name, number: null, url: null, site: null, base: false })),
];
