// Fichas para imprimir. when diz em que momento servem: Antes, Durante ou Depois da sessão. art é a imagem do campo que a ilustra. Blocos: texto, { list }, { check }, { lines: [pergunta, linhas] }, { table: [colunas, linhas ou textos da primeira coluna] }, { draw }, { study }.
export default [
  { id: 'genograma', art: [['Avó', 'mulher', -1, -1.2, 0], ['Avô', 'homem', 1, -1.2, 0], ['Mãe', 'mulher', 0, 0, 0], ['Cliente', 'mulher', 0, 1.2, 0]], when: 'Antes', title: 'Genograma', line: 'Três gerações, com os símbolos e um espaço para desenhar.', parts: [
    ['Símbolos', [{ draw: 'simbolos' }]],
    ['A minha família', [{ draw: 'folha' }]],
    ['Acontecimentos', [{ table: [['Ano', 'Quem', 'O que aconteceu'], 6] }]],
  ] },
  { id: 'preparar', art: [['Cliente', 'mulher', -0.9, 0, 90], ['Questão', 'caixa', 0.9, 0, 0]], when: 'Antes', title: 'Preparar uma sessão', line: 'Da primeira conversa às pessoas a colocar.', parts: [
    ['Antes de aceitar', [{ check: ['A pessoa vem por vontade própria.', 'Não está em crise aguda nem sob efeito de álcool ou drogas.', 'Perguntei por acompanhamento médico ou psicológico e por medicação.', 'Expliquei o que é, o que não é, o preço e a duração.', 'Tenho um contacto próximo, se a sessão for à distância.'] }]],
    ['A questão', [{ lines: ['Nas palavras do cliente', 2] }, { lines: ['O que seria diferente se corresse bem', 1] }]],
    ['Factos', [{ lines: ['Pais, irmãos, companheiros e filhos', 1] }, { lines: ['Mortes precoces, separações, migrações, relações anteriores', 1] }, { lines: ['O que se repete, quem falta e o que o cliente não sabe', 2] }]],
    ['Por onde começo', [{ lines: ['O meu resumo, em duas frases, e o que o cliente corrigiu', 1] }, { lines: ['Quem coloco primeiro e porquê', 1] }, { lines: ['O que me faria parar', 1] }]],
  ] },
  { id: 'semanas', art: [['Mãe', 'mulher', -1.2, -0.4, 90], ['Cliente', 'mulher', 0.4, 0.2, 90]], when: 'Depois', title: 'As semanas depois da sessão', line: 'Para dar ao cliente: uma pergunta por semana, sem obrigação.', parts: [
    ['', ['Não há trabalhos de casa. Se uma pergunta não lhe disser nada, salte-a. Se lhe fizer mal, pare e fale com alguém. Convém deixar passar algum tempo antes de decisões importantes.']],
    ['Primeira semana', [{ lines: ['O que me ficou da sessão? Uma imagem, uma frase, ou nada.', 2] }]],
    ['Segunda semana', [{ lines: ['Em que momento do dia me senti mais no meu lugar?', 2] }]],
    ['Terceira semana', [{ lines: ['Há alguma coisa que costumo fazer pelos outros e que podia deixar com eles?', 2] }]],
    ['Quarta semana', [{ lines: ['Que passo pequeno quero dar? Com quem posso falar dele?', 2] }]],
    ['Se não se sentir bem', [{ list: ['Emergência: **112**', 'Prevenção do suicídio e apoio psicológico, a qualquer hora: **1411**', 'SNS 24: **808 24 24 24**'] }, { lines: ['Quem me acompanhou na sessão, e como o contacto', 1] }, 'Não altere medicação nem tratamentos por causa da sessão.']],
  ] },
  { id: 'registo', art: [['Mãe', 'mulher', -1.1, -0.7, 60], ['Pai', 'homem', 1.1, -0.7, 120], ['Cliente', 'mulher', 0, 0.9, 0]], when: 'Durante', title: 'Registo de uma constelação', line: 'Dois campos para desenhar e o que se observou.', parts: [
    ['Questão e data', [{ lines: ['', 1] }]],
    ['Imagem inicial e imagem final', [{ draw: 'campos' }]],
    ['Movimentos', [{ table: [['O que se moveu', 'O que mudou', 'Hipótese (talvez…)'], 5] }]],
    ['Fecho', [{ lines: ['Frases que o cliente aceitou', 1] }, { lines: ['Como ficou o cliente', 1] }, { lines: ['O que combinámos', 1] }]],
    ['', ['Use iniciais ou um código em vez do nome. Guarde esta folha em lugar fechado.']],
  ] },
  { id: 'consentimento', art: [['Terapeuta', 'pessoa', -1, 0, 90], ['Cliente', 'mulher', 1, 0, 270]], when: 'Antes', title: 'Consentimento informado', line: 'Um modelo para adaptar e ler com o cliente.', parts: [
    ['O que vai acontecer', ['A constelação familiar é um trabalho de observação com representantes ou figuras. Não é um ato médico nem psicológico, e não substitui tratamentos. Os estudos sobre o método são poucos e não garantem resultados.', { study: 'revisao' }, 'Podem surgir emoções fortes durante a sessão e nos dias seguintes.']],
    ['Compreendi que', [{ check: ['posso parar a qualquer momento, sem explicar;', 'não devo alterar medicação nem tratamentos por causa da sessão;', 'nenhum encontro fica gravado sem a minha autorização escrita;', 'o que se passa aqui é confidencial, exceto perante perigo grave para alguém ou obrigação legal;', 'posso pedir para ver, corrigir ou apagar os meus dados.'] }]],
    ['Dados úteis', [{ lines: ['Acompanhamento de saúde atual, se quiser indicar', 1] }, { lines: ['Contacto de uma pessoa próxima', 1] }, { lines: ['Preço e duração combinados', 1] }]],
    ['Assinaturas', [{ table: [['Cliente', 'Quem conduz', 'Data'], 1] }, 'Modelo para estudo. Antes de o usar com clientes, peça a um jurista que o adapte à sua atividade.']],
  ] },
  { id: 'etica', art: [['Cliente', 'mulher', 0, 0.7, 180], ['Terapeuta', 'pessoa', 0, -1, 0]], when: 'Antes', title: 'Lista de verificação ética', line: 'Antes, durante e depois de cada sessão.', parts: [
    ['Antes', [{ check: ['Tenho formação para este pedido. Se não tenho, encaminho.', 'Não há relação pessoal ou negócio entre nós.', 'Falámos de limites, de confidencialidade e de como parar.', 'Estou descansado e disponível.'] }]],
    ['Durante', [{ check: ['Peço licença antes de tocar, de propor uma frase ou de incluir alguém.', 'Digo “talvez” e pergunto.', 'Não anuncio factos escondidos nem causas de doença.', 'Não peço a uma vítima que perdoe, agradeça ou se aproxime.', 'Vigio o cliente e não só o campo.'] }]],
    ['Depois', [{ check: ['Todos saíram do papel.', 'O cliente está presente e sabe como me contactar.', 'Pedi aos participantes que guardem segredo e não comentem.', 'Registei o essencial, sem o nome completo.', 'Sei o que quero levar à supervisão.'] }]],
    ['Contactos em Portugal', [{ list: ['Emergência: **112**', 'Prevenção do suicídio e apoio psicológico, a qualquer hora: **1411**', 'SNS 24, com aconselhamento psicológico: **808 24 24 24**', 'APAV, apoio à vítima: **116 006**'] }, { lines: ['Médico e psicólogos para quem encaminho', 3] }]],
  ] },
  { id: 'avaliacao', art: [['Aluno', 'homem', -0.9, 0.5, 45], ['Quem acompanha', 'mulher', 0.9, 0.5, 315], ['Estudo', 'caixa', 0, -0.8, 0]], when: 'Depois', title: 'Avaliação da prática', line: 'Para quem acompanha um aluno comentar três estudos.', parts: [
    ['Aluno e estudos', [{ lines: ['Nome ou iniciais, e título dos três estudos', 1] }]],
    ['O que se observa', [{ table: [['Critério', 'Ainda não', 'Às vezes', 'Com segurança'], ['Separa o que vê do que imagina', 'Faz perguntas antes de mover', 'Move pouco e uma coisa de cada vez', 'Diz “talvez” e larga a hipótese que não serve', 'Repara nos sinais de quem precisa de parar', 'Sabe quando encaminhar, e para quem', 'Fecha no presente, sem promessas']] }]],
    ['Comentário', [{ lines: ['O que faz bem', 2] }, { lines: ['O que treinar a seguir', 2] }, { lines: ['Próximo passo combinado, e data', 1] }]],
    ['', ['Esta folha acompanha a aprendizagem. Não é um certificado e não autoriza a trabalhar com clientes.']],
  ] },
  { id: 'reflexao', art: [['Terapeuta', 'pessoa', 0, 0, 0, 'baixo']], when: 'Depois', title: 'Reflexão e supervisão', line: 'Para o terapeuta preencher depois da sessão.', parts: [
    ['O que vi', [{ lines: ['Factos e observações, sem explicações', 2] }]],
    ['O que pensei', [{ lines: ['A minha hipótese', 2] }, { lines: ['O que a confirmou ou a fez cair', 2] }]],
    ['O que se passou comigo', [{ lines: ['Quando tive pressa, medo ou vontade de salvar', 1] }, { lines: ['O que senti no corpo, e se já lá estava antes', 1] }, { lines: ['O que esta história tem de parecido com a minha', 1] }, { lines: ['O que o cliente pareceu esperar de mim, e o que fiz com isso', 1] }]],
    ['O que levo', [{ lines: ['Uma coisa que repetia', 1] }, { lines: ['Uma coisa que fazia de outra forma', 1] }, { lines: ['A pergunta para a supervisão', 2] }]],
  ] },
];
