// Qual passo a passo mostrar em /baixar. O caminho muda com o aparelho e o navegador.

export type InstallGuide =
  | 'safari-27' // menu da página, à esquerda do endereço
  | 'safari-26' // três pontos, à direita do endereço
  | 'safari' // botão Compartilhar na barra
  | 'ios-outro' // Chrome, Instagram e outros: abrir no Safari
  | 'chrome'
  | 'samsung'
  | 'android-outro' // Instagram, Firefox e outros: abrir no Chrome
  | 'computador';

export function installGuide(userAgent: string, touchPoints = 0): InstallGuide {
  // O iPad se apresenta como Mac, mas tem tela de toque.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (ios) {
    // Só o Safari traz "Version/" e "Safari/" sem o nome de outro app. A versão do iOS no
    // texto fica parada na 18 desde o iOS 26, então vale a do Safari.
    const version = userAgent.match(/Version\/(\d+)/);
    const other = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly/.test(userAgent);
    if (!version || other || !/Safari\//.test(userAgent)) return 'ios-outro';
    if (Number(version[1]) >= 27) return 'safari-27';
    return Number(version[1]) === 26 ? 'safari-26' : 'safari';
  }
  if (/Android/.test(userAgent)) {
    if (/; wv\)|Instagram|FBAN|FBAV|Line\/|TikTok|musical_ly/.test(userAgent)) return 'android-outro';
    if (/SamsungBrowser/.test(userAgent)) return 'samsung';
    if (/Chrome\//.test(userAgent) && !/EdgA|OPR\/|DuckDuckGo/.test(userAgent)) return 'chrome';
    return 'android-outro';
  }
  return 'computador';
}
