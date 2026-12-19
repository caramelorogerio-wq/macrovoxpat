export function mensagemErroTesteVoz(erro: string): string {
  switch (erro) {
    case "network":
      return "O navegador indicou um erro de ligação ao serviço de voz. Pode ser a rede ou o serviço; este teste não confirma um bloqueio do hospital.";
    case "not-allowed":
    case "service-not-allowed":
      return "O acesso ao microfone ou ao serviço de voz foi recusado. Verifique as permissões do site; podem existir restrições do computador.";
    case "audio-capture":
      return "Não foi possível captar áudio. Verifique o microfone seleccionado e se está a ser usado por outra aplicação.";
    case "no-speech":
      return "Não foi detectada fala. Tente novamente e diga ajuda perto do microfone.";
    default:
      return "O teste terminou sem reconhecer a frase. Tente novamente.";
  }
}