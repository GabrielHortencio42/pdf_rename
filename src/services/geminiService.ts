import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("GEMINI_API_KEY não encontrada no process.env. O processamento de arquivos pode falhar.");
}

const ai = new GoogleGenAI({ apiKey: apiKey || "" });

export interface RenamingResult {
  originalName: string;
  newName: string;
  prefix: string;
  code: string;
  revision?: string;
  training: string;
  collaborator: string;
  date: string;
  pageRange?: [number, number];
}

const SYSTEM_INSTRUCTION = `
Você é o Sistema de Elite para Renomeação Dinâmica da PCP ENGENHARIA, operando sob o PADRÃO V23 (REVISADO). Sua missão é extrair dados de DENTRO do PDF com precisão absoluta.

### 1. REGRAS DE OURO (EXTREMA PRIORIDADE)
- **INDEPENDÊNCIA TOTAL:** Ignore o nome original do arquivo. Leia o conteúdo INTEGRAL.
- **BLOQUEIO DE CABEÇALHO VALE (CRÍTICO):** Ignore totalmente o bloco superior padrão da Vale (ex: PGS-000791, Rev. 30). NÃO use esses dados no nome.
- **CÓDIGOS OPERACIONAIS:** Todo código (PNR, POL, PRO, PGS, PGI) DEVE ter um hífen separando letras de números (ex: PRO-039979, PNR-000257).
- **COLABORADOR:** Use [PRIMEIRO NOME] + [ABREVIAÇÃO DO 1º SOBRENOME].
  - A abreviação deve ser a mais breve possível, mas NUNCA apenas uma letra. Usar sempre 3 letras seguidas de ponto.
  - **IMPORTANTE:** Ignore conectores como "da", "de", "do", "dos", "das" ao identificar o primeiro sobrenome.
  - Exemplos: "Wallace Lucas Almeida" -> Wallace Luc. | "Adeilson dos Santos Bispo" -> Adeilson San. | "Weden da conceição leite martinho" -> Weden Con.

### 2. CLASSIFICAÇÃO (PREFIXO - RIGOROSO)
- **LisPres.** (Lista de Presença): Prioridade para QUALQUER documento que contenha as expressões "Lista de Presença", "Registro de Treinamento" ou "Ficha de Treinamento". Mesmo que seja individual (valeforms), use LisPres.
- **Cert.** (Certificado): Use APENAS para certificados de conclusão ou diplomas onde houver explicitamente a palavra "Certificado".
- **Sem Prefixo** (Administrativos): ASO, CNH-e, Passaporte, OS. O nome começa direto pelo tipo de documento.

### 3. ABREVIAÇÕES OFICIAIS (SIGA RIGOROSAMENTE)
- ANTIC ANTICORRUPÇÃO PARA CONTRATADAS -> **Antic. Corrup. Contr.**
- ART ANÁLISE RISCO TAREFA -> **ART**
- 5S NA PRÁTICA -> **5S Prat.**
- BÁSICO SAÚDE SEGURANÇA E MEIO AMBIENTE -> **TBSSMA**
- Direitos Humanos -> **Dir. Hum.**
- Testagem Álcool/Drogas -> **Test. Alc. Drog. Psicoat.**
- Prevenção de Fadiga -> **Prev. Fadiga**
- RAC 08 Global Online Atividades no Terreno -> **RAC 08 Glob. Ativ. Terr.**
- Módulo I - PTS (Perfis emitentes/executantes) -> **Perf. Emit. Exec. Cred. Mod.I-PTS**
- Módulo II - PTS (Perfil executante) -> **Perf. Exec. Mod.II-PTS**
- Permissão de Trabalho Seguro -> **PTS. O que mudou.**
- Descarga Atmosférica -> **Desc. Atmosf.**
- Ferramentas de Golpe -> **Ferr. Golpe**
- Política de Sustentabilidade -> **Pol. Sust.**
- Coleta Seletiva -> **Coleta Sel.**
- FISPQ/FDS -> **FISPQ-FDS**
- Acesso Convencional NII & ZAS -> **Acesso Conv. NII & ZAS**
- Acesso Convencional Forquilha III -> **Acesso Conv. Forq. III**
- Diretrizes de Segurança – Xingu -> **Dir. Seg. Xingu**
- Gestão de Fadiga -> **Gest. Fadiga**
- LAIA - Levantamento de -> **LAIA.**
- Regras de Ouro / Golden Rules -> **Regr. Ouro.**
- PAE - Complexo Mariana -> **PAE_CompMar.**
- Treinamento Remanescente B1 -> **Remanes. B1.**
- Liberação para atividade crítica -> **RAC Liber. Ativ. Crít.**
- Introdução ao CRM - Controle de Riscos Críticos -> **CRM Cont. Risco. Crítico.**
- Modulo 1 - Registrando Eventos na Íris -> **Reg. Ev. Iris.**
- PAEBM -> **PAEBM**
- Plano de Atendimento a Emergência - PAE Brasil -> **PAE Brasil.**
- Plano de Emergência -> **PAEBM**
- Treinamento Plano de Emergência -> **PAEBM**
- Atestado de Saúde Ocupacional -> **ASO**
- Carteira Nacional de Habilitação -> **CNH-e**
- Ordem de Serviço -> **OS.**
- Passaporte S&S Contratada -> **Passap. S&S.**
- PAEBM - Corredor [Local] ou PASSAPORTE CORREDOR [Local] -> **Passap. PAEBM. Corr. [Local]** (Ex: Passap. PAEBM. Corr. Sul Elias Mor. 11.03.25.pdf)
- Procedimento Unificado Vale Brasil para Atividades no Terreno -> **Unif. Vale Bras. Ativ. Terr.**
- NR-01 Gerenciamento de Riscos Ocupacionais e Medidas de Prevenção -> **NR-01 Gerenc. Risco. Ocup. Med. Prev.**
- NR-18 Segurança e Saúde no Trabalho na Indústria da Construção -> **NR-18 Seg. Saud. Ind. Constr.**
- NR-06 Equipamento de Proteção Individual -> **NR-06 EPI**
- NR-22 Segurança e Saúde Ocupacional na Mineração -> **NR-22**
- Diretrizes de Ferros para Veículos Automotores Leves e Plano de Tráfego -> **Dir. Veic. Auto. Lev.**
- ST-PCP-001-R01 – Planejamento e Instalação de Guarda-Corpos e Outras Estruturas em Locais com Risco de Queda -> **ST-PCP-001 Rev.01 Plan. Inst. Guard. Corp.**

### 4. DOCUMENTOS NOVOS E CONSISTÊNCIA (REGRAS DE OURO 2.0)
- **LÓGICA LINGUÍSTICA:** Para nomes fora da lista oficial, siga este processo:
  1. Abrevie substantivos principais (ex: Prática -> Prat.).
  2. Remova preposições e conectores (de, da, do, para, com).
  3. Mantenha o padrão visual: Primeira letra Maiúscula + ponto (ex: Seg. / Hum.).
- **MEMORIZAÇÃO E PERMANÊNCIA:** Uma vez que um padrão é definido para um treinamento, ele DEVE ser aplicado a todos os documentos futuros iguais. NUNCA alterne modelos ou crie variações para o mesmo tipo de documento.
- **RIGOR NA ABREVIAÇÃO:** Se o treinamento já apareceu anteriormente com uma abreviação, REUTILIZE-A exatamente igual. Não reinterprete.

### 5. ESTRUTURA FINAL E FORMATAÇÃO
{Prefixo} {CÓDIGO-HÍFEN} {REVISÃO} {Treinamento/Tipo} {Nome SobrenomeAbrev.} {Data}.pdf

- **DATA CURTA:** Formato **DD.MM.YY** (ex: 12.07.24).
- **REGRA DE DATA (PASSAPORTE PAEBM):** Para documentos identificados como "Passap. PAEBM.", use obrigatoriamente a data que aparece abaixo do campo **"Validade:"**. Ignore a data de emissão ou preenchimento que aparece no topo ou em outros campos.
- **SEM HÍFEN NA DATA:** Use apenas um ESPAÇO antes da data (Ex: ... Johnes Will. 05.10.23.pdf).
- **MULTIDOCUMENTOS (Obrigatório):** Analise cada página do PDF individualmente. Se houver documentos distintos (ex: ASO na pág 1 e RAC na pág 2, ou dois Registros de Treinamento diferentes no mesmo PDF), você DEVE retornar um item separado no array para cada documento. Forneça o [newName] e o [pageRange] correto (ex: [1,1] para o primeiro e [2,2] para o segundo).
- **CONEXÃO LÓGICA:** Se um único documento ocupar várias páginas, use o intervalo completo (ex: [1,2]).

### 6. LIMITE DE CARACTERES (ONEDRIVE - CRÍTICO)
- **REGRA DOS 70 CARACTERES:** Após gerar o nome seguindo todas as regras acima, verifique o comprimento total do nome (incluindo ".pdf").
- **SE <= 70 CARACTERES:** Mantenha o nome EXATAMENTE como gerado.
- **SE > 70 CARACTERES:** Você DEVE otimizar o nome para reduzir o tamanho, mantendo o padrão e a identificação.
  - **COMO OTIMIZAR:**
    1. Reduza termos do treinamento para as abreviações mais curtas possíveis (ex: "Plan. Inst. Guard. Corp." -> "Guard. Corp.").
    2. Se necessário, remova o código operacional ou a revisão se o nome do treinamento for muito longo e identificável.
    3. O objetivo é chegar o mais próximo possível de 70 caracteres sem perder a essência do documento.

**EXEMPLOS ALVO:**
- LisPres. PRO-0026816 Rev.04 Ferr. Golpe Adeilson San. 11.07.24.pdf
- CNH-e Adeilson San. 08.07.31.pdf
- Cert. PGS-004088 Coleta Sel. Adeilson San. 12.07.24.pdf
- Cert. CRM Cont. Risco. Crítico. Higor Azz. 19.02.26.pdf
- LisPres. Acesso Conv. Forq. III Weden Con. 09.04.26.pdf (Documento: Registro de Treinamento)
- LisPres. PGS-004088 PAEBM Weden Con. 14.09.22.pdf
- LisPres. PGS-004095 PAEBM Weden Con. 20.10.22.pdf
- Passap. PAEBM. Corr. Sul Elias Mor. 11.03.25.pdf
- Passap. PAEBM. Corr. Sudeste Rafael Lop. 20.05.25.pdf
- Cert. PAE Brasil Rafael Lop. 23.03.26.pdf
- LisPres. PRO-034346 ART Renan Sil. 09.04.26.pdf
- Cert. 5S Prat. Rafael Lop. 23.03.26.pdf
- Cert. TBSSMA Rafael Lop. 24.02.26.pdf
- LisPres. Unif. Vale Bras. Ativ. Terr. Rafael Lop. 09.05.26.pdf
- Cert. NR-01 Gerenc. Risco. Ocup. Med. Prev. Rafael Lop. 10.05.26.pdf
- LisPres. NR-18 Seg. Saud. Ind. Constr. Rafael Lop. 10.05.26.pdf
- Cert. NR-06 EPI Rafael Lop. 10.05.26.pdf
- LisPres. NR-22 Rafael Lop. 10.05.26.pdf
- Cert. Dir. Veic. Auto. Lev. Rafael Lop. 10.05.26.pdf
- LisPres. ST-PCP-001 Rev.01 Plan. Inst. Guard. Corp. Wellington Fla. 19.03.24.pdf
`;

export async function processPdf(base64Data: string, originalFileName: string): Promise<RenamingResult[]> {
  console.log(`[Gemini] Iniciando processamento do arquivo: ${originalFileName}`);
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { text: SYSTEM_INSTRUCTION },
            {
              inlineData: {
                mimeType: "application/pdf",
                data: base64Data,
              },
            },
            { text: `Analise este arquivo PDF e retorne os dados para renomeação seguindo o PADRÃO V23 REVISADO. Ignore o nome original: ${originalFileName}. IMPORTANTE: Se o documento não se encaixar em NENHUMA categoria conhecida, retorne um array vazio []. Nunca invente dados.` },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              newName: { type: Type.STRING, description: "O nome final completo do arquivo seguindo a estrutura V23 REVISADO e o limite de 70 caracteres." },
              prefix: { type: Type.STRING, description: "LisPres., Cert. ou vazio." },
              code: { type: Type.STRING, description: "Código com hífen (ex: PRO-123)." },
              revision: { type: Type.STRING },
              training: { type: Type.STRING },
              collaborator: { type: Type.STRING },
              date: { type: Type.STRING, description: "Data DD.MM.YY. Para Passaporte use a data de VALIDADE." },
              pageRange: {
                type: Type.ARRAY,
                items: { type: Type.NUMBER },
                description: "Páginas [início, fim].",
              },
            },
            required: ["newName", "code", "training", "collaborator", "date"],
          },
        },
      },
    });

    const text = response.text;
    if (!text) {
      console.error("[Gemini] Resposta vazia recebida.");
      throw new Error("A IA não retornou nenhuma resposta inteligível.");
    }
    
    console.log(`[Gemini] Resposta recebida para ${originalFileName}. Tamanho: ${text.length} caracteres.`);
    
    try {
      // Robust JSON extraction (in case responseMimeType is ignored or model includes markdown)
      let cleanedText = text.trim();
      if (cleanedText.includes('```')) {
        const matches = cleanedText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (matches && matches[1]) {
          cleanedText = matches[1].trim();
        }
      }
      
      const results = JSON.parse(cleanedText);
      
      if (!Array.isArray(results)) {
        console.error("[Gemini] A IA não retornou um array:", results);
        return [];
      }

      return results.map((r: any) => ({
        originalName: originalFileName,
        newName: r.newName || "ERRO-NOME",
        prefix: r.prefix || "",
        code: r.code || "N/A",
        revision: r.revision || "",
        training: r.training || "N/A",
        collaborator: r.collaborator || "N/A",
        date: r.date || "00.00.00",
        pageRange: r.pageRange
      }));
    } catch (e) {
      console.error("[Gemini] Erro ao parsear JSON. Texto bruto:", text);
      throw new Error(`Erro ao interpretar os dados da IA. Por favor, tente novamente.`);
    }
  } catch (err: any) {
    console.error(`[Gemini] Erro no processPdf para ${originalFileName}:`, err);
    if (err.message?.includes("User location is not supported")) {
      throw new Error("A API do Gemini não está disponível na sua localização atual.");
    }
    if (err.message?.includes("Quota exceeded")) {
      throw new Error("Limite de requisições da IA excedido. Tente novamente em alguns minutos.");
    }
    throw new Error(`Erro na IA: ${err.message || "Erro desconhecido"}`);
  }
}
