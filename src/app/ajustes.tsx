import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Botao, Campo, Cartao, Segmentos, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { buscarPerfil, salvarPerfil } from '@/db/perfil';
import { exportarBackup, importarBackup } from '@/lib/backup';
import { lerNumero } from '@/lib/numeros';

type Form = {
  nome: string;
  altura: string;
  nascimento: string;
  sexo: 'M' | 'F' | '';
  metaAgua: string;
  metaPeso: string;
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
  const db = useSQLiteContext();
  const [form, setForm] = useState<Form | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const p = await buscarPerfil(db);
    setForm({
      nome: p.nome,
      altura: numTexto(p.altura_cm),
      nascimento: mostrarData(p.data_nascimento),
      sexo: p.sexo ?? '',
      metaAgua: String(p.meta_agua_ml),
      metaPeso: numTexto(p.meta_peso_kg),
    });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const mudar = (campo: keyof Form) => (valor: string) =>
    setForm((f) => (f ? { ...f, [campo]: valor } : f));

  const salvar = async () => {
    if (!form) return;
    const altura = form.altura.trim() ? lerNumero(form.altura) : null;
    const metaAgua = lerNumero(form.metaAgua);
    const metaPeso = form.metaPeso.trim() ? lerNumero(form.metaPeso) : null;
    const nascimento = form.nascimento.trim() ? lerData(form.nascimento) : null;

    const erros: string[] = [];
    if (form.altura.trim() && (altura === null || altura < 50 || altura > 250))
      erros.push('Altura deve estar entre 50 e 250 cm.');
    if (metaAgua === null || metaAgua < 500 || metaAgua > 8000)
      erros.push('Meta de água deve estar entre 500 e 8000 ml.');
    if (form.metaPeso.trim() && (metaPeso === null || metaPeso < 20 || metaPeso > 400))
      erros.push('Meta de peso deve estar entre 20 e 400 kg.');
    if (form.nascimento.trim() && !nascimento) erros.push('Data de nascimento no formato dd/mm/aaaa.');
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
    });
    Alert.alert('Pronto', 'Perfil salvo.');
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
    <Tela titulo="Ajustes" carregando={!form}>
      {form ? (
        <>
          <Cartao titulo="Perfil">
            <Campo rotulo="Nome" value={form.nome} onChangeText={mudar('nome')} autoCapitalize="words" />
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
                onChangeText={mudar('nascimento')}
                placeholder="dd/mm/aaaa"
                keyboardType="numbers-and-punctuation"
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
                  { valor: 'F', rotulo: 'Feminino' },
                  { valor: 'M', rotulo: 'Masculino' },
                ]}
                valor={form.sexo}
                onChange={(v) => setForm({ ...form, sexo: v })}
              />
            </View>
          </Cartao>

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
          </Cartao>

          <Botao rotulo="Salvar" onPress={salvar} />

          <Cartao titulo="Backup">
            <ThemedText type="small" themeColor="textSecondary">
              Os dados ficam só neste celular. Exporte um backup de vez em quando e guarde no
              Drive ou mande para você mesmo, para não perder o histórico.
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
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
