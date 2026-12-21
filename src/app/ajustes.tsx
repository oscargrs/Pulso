import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { Carregando } from '@/components/carregando';
import { CartaoAparencia } from '@/components/cartao-aparencia';
import { CartaoSobre } from '@/components/cartao-sobre';
import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, Segmentos, Tela } from '@/components/ui';
import { useCarga } from '@/hooks/use-carga';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buscarPerfil, salvarPerfil } from '@/db/perfil';
import {
  ErroGemini,
  lerChaveGemini,
  lerModeloGemini,
  MODELO_PADRAO,
  salvarChaveGemini,
  salvarModeloGemini,
  testarGemini,
} from '@/features/alimentacao/gemini';
import {
  abrirConfiguracoes,
  disponibilidade,
  NOME_TIPO,
  pedirPermissoes,
  tiposLiberados,
  type Disponibilidade,
  type TipoDado,
} from '@/features/saude/health-connect';
import {
  lerMetaExercicioSemana,
  lerMetaPassos,
  META_EXERCICIO_PADRAO,
  META_PASSOS_PADRAO,
  salvarMetaExercicioSemana,
  salvarMetaPassos,
} from '@/features/saude/metas';
import { exportarBackup, importarBackup } from '@/lib/backup';
import { lerNumero } from '@/lib/numeros';

type Form = {
  nome: string;
  altura: string;
  nascimento: string;
  sexo: 'M' | 'F' | '';
  metaAgua: string;
  metaPeso: string;
  metaKcal: string;
  metaPassos: string;
  metaExercicio: string;
};

const numTexto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));

/** "25/03/1990" -> "1990-03-25"; null se inválida */
function lerData(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mes, a] = m.map(Number);
  const dt = new Date(a, mes - 1, d);
  if (dt.getDate() !== d || dt.getMonth() !== mes - 1 || a < 1900 || dt > new Date()) return null;
  return `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function mostrarData(iso: string | null) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

export default function TelaAjustes() {
  const tema = useTheme();
  const db = useSQLiteContext();
  const [form, setForm] = useState<Form | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [temChave, setTemChave] = useState(false);
  const [novaChave, setNovaChave] = useState('');
  const [modelo, setModelo] = useState('');
  const [testando, setTestando] = useState(false);

  const carregar = useCallback(async () => {
    const p = await buscarPerfil(db);
    setForm({
      nome: p.nome,
      altura: numTexto(p.altura_cm),
      nascimento: mostrarData(p.data_nascimento),
      sexo: p.sexo ?? '',
      metaAgua: String(p.meta_agua_ml),
      metaPeso: numTexto(p.meta_peso_kg),
      metaKcal: p.meta_kcal ? String(p.meta_kcal) : '',
      metaPassos: String(await lerMetaPassos(db)),
      metaExercicio: String(await lerMetaExercicioSemana(db)),
    });
    setTemChave(!!(await lerChaveGemini()));
    const m = await lerModeloGemini(db);
    setModelo(m === MODELO_PADRAO ? '' : m);
  }, [db]);

  const carga = useCarga(carregar, { aoVoltarAoApp: false });

  const mudar = (campo: keyof Form) => (valor: string) =>
    setForm((f) => (f ? { ...f, [campo]: valor } : f));

  /** Só números; as barras de dd/mm/aaaa entram sozinhas enquanto se digita. */
  const mudarNascimento = (valor: string) => {
    const d = valor.replace(/\D/g, '').slice(0, 8);
    const data =
      d.slice(0, 2) +
      (d.length > 2 ? '/' + d.slice(2, 4) : '') +
      (d.length > 4 ? '/' + d.slice(4) : '');
    mudar('nascimento')(data);
  };

  const salvar = async () => {
    if (!form) return;
    const altura = form.altura.trim() ? lerNumero(form.altura) : null;
    const metaAgua = lerNumero(form.metaAgua);
    const metaPeso = form.metaPeso.trim() ? lerNumero(form.metaPeso) : null;
    const nascimento = form.nascimento.trim() ? lerData(form.nascimento) : null;
    const metaKcal = form.metaKcal.trim() ? lerNumero(form.metaKcal) : null;
    const metaPassos = form.metaPassos.trim() ? lerNumero(form.metaPassos) : null;
    const metaExercicio = form.metaExercicio.trim() ? lerNumero(form.metaExercicio) : null;

    const erros: string[] = [];
    if (form.altura.trim() && (altura === null || altura < 50 || altura > 250))
      erros.push('Altura deve estar entre 50 e 250 cm.');
    if (metaAgua === null || metaAgua < 500 || metaAgua > 8000)
      erros.push('Meta de água deve estar entre 500 e 8000 ml.');
    if (form.metaPeso.trim() && (metaPeso === null || metaPeso < 20 || metaPeso > 400))
      erros.push('Meta de peso deve estar entre 20 e 400 kg.');
    if (form.metaKcal.trim() && (metaKcal === null || metaKcal < 800 || metaKcal > 6000))
      erros.push('Meta de calorias deve estar entre 800 e 6000 kcal.');
    if (form.metaPassos.trim() && (metaPassos === null || metaPassos < 500 || metaPassos > 50000))
      erros.push('Meta de passos deve estar entre 500 e 50000.');
    if (
      form.metaExercicio.trim() &&
      (metaExercicio === null || metaExercicio < 10 || metaExercicio > 2000)
    )
      erros.push('Meta de exercício deve estar entre 10 e 2000 minutos por semana.');
    if (form.nascimento.trim() && !nascimento)
      erros.push('Data de nascimento no formato dd/mm/aaaa.');
    if (erros.length) {
      Alert.alert('Confira os dados', erros.join('\n'));
      return;
    }

    await salvarPerfil(db, {
      nome: form.nome.trim(),
      altura_cm: altura,
      data_nascimento: nascimento,
      sexo: form.sexo || null,
      meta_agua_ml: Math.round(metaAgua!),
      meta_peso_kg: metaPeso,
      meta_kcal: metaKcal === null ? null : Math.round(metaKcal),
    });
    await salvarMetaPassos(db, metaPassos);
    await salvarMetaExercicioSemana(db, metaExercicio);
    // Campo vazio volta para o padrão: mostra o valor que passou a valer
    setForm({
      ...form,
      metaPassos: metaPassos === null ? String(META_PASSOS_PADRAO) : form.metaPassos,
      metaExercicio: metaExercicio === null ? String(META_EXERCICIO_PADRAO) : form.metaExercicio,
    });
    Alert.alert('Pronto', 'Perfil salvo.');
  };

  const salvarIa = async () => {
    const chave = novaChave.trim();
    setTestando(true);
    try {
      const chaveParaTestar = chave || (await lerChaveGemini());
      if (!chaveParaTestar) {
        Alert.alert('Falta a chave', 'Cole sua chave do Gemini antes de salvar.');
        return;
      }
      await testarGemini(chaveParaTestar, modelo || MODELO_PADRAO);
      if (chave) await salvarChaveGemini(chave);
      await salvarModeloGemini(db, modelo);
      setNovaChave('');
      setTemChave(true);
      Alert.alert('Pronto', 'A chave funcionou e foi salva neste celular.');
    } catch (e) {
      const msg = e instanceof ErroGemini ? e.message : String((e as Error).message ?? e);
      Alert.alert('Não funcionou', msg);
    } finally {
      setTestando(false);
    }
  };

  const removerChave = () => {
    Alert.alert('Remover chave', 'A estimativa por IA deixa de funcionar até cadastrar outra.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          await salvarChaveGemini(null);
          setTemChave(false);
        },
      },
    ]);
  };

  const exportar = async () => {
    setOcupado(true);
    try {
      await exportarBackup(db);
    } catch (e) {
      Alert.alert('Não foi possível exportar', String((e as Error).message ?? e));
    } finally {
      setOcupado(false);
    }
  };

  const importar = () => {
    Alert.alert(
      'Restaurar backup',
      'Todos os dados atuais deste celular serão substituídos pelos do arquivo. Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            setOcupado(true);
            try {
              if (await importarBackup(db)) {
                await carregar();
                Alert.alert('Pronto', 'Backup restaurado.');
              }
            } catch (e) {
              Alert.alert('Não foi possível restaurar', String((e as Error).message ?? e));
            } finally {
              setOcupado(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Tela titulo="Ajustes" carregando={!form} carga={carga} voltar>
      {form ? (
        <>
          <Cartao titulo="Perfil">
            <Campo
              rotulo="Nome"
              value={form.nome}
              onChangeText={mudar('nome')}
              autoCapitalize="words"
            />
            <View style={estilos.linha}>
              <Campo
                rotulo="Altura (cm)"
                value={form.altura}
                onChangeText={mudar('altura')}
                keyboardType="decimal-pad"
                style={estilos.flex}
              />
              <Campo
                rotulo="Nascimento"
                value={form.nascimento}
                onChangeText={mudarNascimento}
                placeholder="dd/mm/aaaa"
                keyboardType="number-pad"
                maxLength={10}
                style={estilos.flex}
              />
            </View>
            <View style={{ gap: Spacing.one }}>
              <ThemedText type="small" themeColor="textSecondary">
                Sexo (para estimar calorias)
              </ThemedText>
              <Segmentos
                opcoes={[
                  { valor: '', rotulo: 'Não informar' },
                  { valor: 'F', rotulo: 'Feminino', cor: '#E0518A' },
                  { valor: 'M', rotulo: 'Masculino', cor: '#2F7DEB' },
                ]}
                valor={form.sexo}
                onChange={(v) => setForm({ ...form, sexo: v })}
              />
            </View>
          </Cartao>

          <CartaoAparencia />

          <Cartao titulo="Metas">
            <View style={estilos.linha}>
              <Campo
                rotulo="Água por dia (ml)"
                value={form.metaAgua}
                onChangeText={mudar('metaAgua')}
                keyboardType="number-pad"
                style={estilos.flex}
              />
              <Campo
                rotulo="Peso desejado (kg)"
                value={form.metaPeso}
                onChangeText={mudar('metaPeso')}
                keyboardType="decimal-pad"
                placeholder="opcional"
                style={estilos.flex}
              />
            </View>
            <Campo
              rotulo="Calorias por dia (kcal)"
              value={form.metaKcal}
              onChangeText={mudar('metaKcal')}
              keyboardType="number-pad"
              placeholder="vazio = estimar pelo perfil e peso"
            />
            <Campo
              rotulo="Passos por dia"
              value={form.metaPassos}
              onChangeText={mudar('metaPassos')}
              keyboardType="number-pad"
              placeholder={String(META_PASSOS_PADRAO)}
            />
            <Campo
              rotulo="Exercício por semana (minutos)"
              value={form.metaExercicio}
              onChangeText={mudar('metaExercicio')}
              keyboardType="number-pad"
              placeholder={`${META_EXERCICIO_PADRAO} (recomendação da OMS)`}
            />
          </Cartao>

          <Botao rotulo="Salvar" onPress={salvar} />

          <CartaoHealthConnect />

          <Cartao titulo="Estimativa de comida (IA)">
            <ThemedText type="small" themeColor="textSecondary">
              Usa o Gemini do Google para estimar calorias a partir do que você descreve. A chave é
              gratuita e fica guardada só neste celular, fora do backup. No plano gratuito o Google
              pode usar o texto enviado para melhorar os modelos.
            </ThemedText>
            <Botao
              rotulo="Pegar uma chave grátis"
              variante="texto"
              onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}
            />
            <Campo
              rotulo={temChave ? 'Chave salva. Cole outra para trocar' : 'Chave do Gemini'}
              value={novaChave}
              onChangeText={setNovaChave}
              placeholder={temChave ? '••••••••' : 'Cole aqui'}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Campo
              rotulo="Modelo (avançado; vazio usa sempre o Flash mais novo)"
              value={modelo}
              onChangeText={setModelo}
              placeholder={MODELO_PADRAO}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={estilos.linha}>
              {temChave ? (
                <Botao
                  rotulo="Remover chave"
                  variante="secundario"
                  onPress={removerChave}
                  desabilitado={testando}
                  style={estilos.flex}
                />
              ) : null}
              <Botao
                rotulo="Testar e salvar"
                cor="comida"
                onPress={salvarIa}
                desabilitado={testando || (!novaChave.trim() && !temChave)}
                style={estilos.flex}
              />
            </View>
            {testando ? <Carregando cor={tema.primary} /> : null}
          </Cartao>

          <Cartao titulo="Backup">
            <ThemedText type="small" themeColor="textSecondary">
              Os dados ficam só neste celular. Exporte um backup de vez em quando e guarde no Drive
              ou mande para você mesmo, para não perder o histórico.
            </ThemedText>
            <View style={estilos.linha}>
              <Botao
                rotulo="Exportar"
                variante="secundario"
                onPress={exportar}
                desabilitado={ocupado}
                style={estilos.flex}
              />
              <Botao
                rotulo="Restaurar"
                variante="secundario"
                onPress={importar}
                desabilitado={ocupado}
                style={estilos.flex}
              />
            </View>
          </Cartao>

          <CartaoSobre />
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linhaHc: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 28 },
  linha: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});

// As calorias vão junto com os exercícios; não precisam de linha própria
const TODOS_OS_TIPOS = (Object.keys(NOME_TIPO) as TipoDado[]).filter(
  (t) => t !== 'ActiveCaloriesBurned' && t !== 'TotalCaloriesBurned'
);

/** Situação da conexão com o Health Connect, de onde vêm passos, sono e batimentos. */
function CartaoHealthConnect() {
  const [estado, setEstado] = useState<Disponibilidade | null>(null);
  const [liberados, setLiberados] = useState<Set<TipoDado>>(new Set());

  const carregar = useCallback(async () => {
    const d = await disponibilidade();
    setEstado(d);
    setLiberados(
      d === 'disponivel' ? await tiposLiberados().catch(() => new Set<TipoDado>()) : new Set()
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const conectar = async () => {
    try {
      setLiberados(await pedirPermissoes());
    } catch (e) {
      Alert.alert('Não foi possível conectar', String((e as Error).message ?? e));
    }
  };

  if (!estado) return null;

  return (
    <Cartao titulo="Pulseira e relógio (Health Connect)">
      {estado === 'indisponivel' ? (
        <ThemedText type="small" themeColor="textSecondary">
          O Health Connect não está disponível neste celular. Ele já vem no Android 14 ou mais novo;
          em versões anteriores, instale o app Health Connect pela Play Store.
        </ThemedText>
      ) : estado === 'precisa-atualizar' ? (
        <ThemedText type="small" themeColor="textSecondary">
          Atualize o Health Connect pela Play Store para o Pulso conseguir ler os dados.
        </ThemedText>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            O Pulso só lê os dados que o app da pulseira (Mi Fitness, Zepp Life) manda para o Health
            Connect. Nada sai do celular.
          </ThemedText>
          <View style={{ gap: Spacing.one }}>
            {TODOS_OS_TIPOS.map((t) => (
              <View key={t} style={estilos.linhaHc}>
                <ThemedText type="small">{NOME_TIPO[t]}</ThemedText>
                <ThemedText
                  type="small"
                  themeColor={liberados.has(t) ? 'sucesso' : 'textSecondary'}>
                  {liberados.has(t) ? 'Liberado' : 'Não liberado'}
                </ThemedText>
              </View>
            ))}
          </View>
          {TODOS_OS_TIPOS.some((t) => !liberados.has(t)) ? (
            <Botao rotulo="Liberar leitura" onPress={conectar} />
          ) : null}
          <Botao rotulo="Abrir Health Connect" variante="texto" onPress={abrirConfiguracoes} />
        </>
      )}
    </Cartao>
  );
}
