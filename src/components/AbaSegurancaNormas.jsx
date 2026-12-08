import React from 'react';
import CampoComAjuda from './CampoComAjuda';
import { sistemaDe, exigenciaFumaca, razaoDensidadeAltitude, num } from '../domain/regras/contexto';

const inp = 'w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500';

function Check({ campo, rotulo, formData, setFormData, porQue }) {
  return (
    <label className="flex items-start gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-100" title={porQue}>
      <input
        type="checkbox"
        checked={formData[campo] === true}
        onChange={(e) => setFormData({ ...formData, [campo]: e.target.checked })}
        className="mt-0.5 w-4 h-4 accent-sky-600"
      />
      <span className="text-xs font-bold text-slate-800">{rotulo}</span>
    </label>
  );
}

function Bloco({ titulo, cor = 'slate', children, nota }) {
  const cores = {
    slate: 'border-slate-200',
    rose: 'border-rose-300 bg-rose-50/30',
    indigo: 'border-indigo-300 bg-indigo-50/30'
  };
  return (
    <section className={`border rounded-2xl p-4 space-y-4 ${cores[cor]}`}>
      <h3 className="text-sm font-black text-slate-900">{titulo}</h3>
      {nota && <p className="text-[11px] text-slate-600 -mt-2">{nota}</p>}
      {children}
    </section>
  );
}

export default function AbaSegurancaNormas({ formData, setFormData, obra = {} }) {
  const set = (campo) => (e) => setFormData({ ...formData, [campo]: e.target.value });
  const sistema = sistemaDe(formData);
  const altitude = num(obra.altitudeM) || 0;
  const props = { formData, setFormData };

  return (
    <div className="space-y-5">
      <Bloco titulo="Seleção na curva do fabricante" nota="Dados lidos na curva ou no software de seleção do fabricante, no ponto de projeto.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CampoComAjuda rotulo="Potência absorvida no ponto (CV)" porQue="É a potência que o rotor realmente consome no ponto de vazão e pressão do projeto. O motor precisa ser 15–20% maior. Sem esse dado o app usa uma estimativa com rendimento de 65%.">
            <input type="number" step="0.01" min="0" className={inp} value={formData.potenciaAbsorvidaCv ?? ''} onChange={set('potenciaAbsorvidaCv')} placeholder="Ex.: 2,4" />
          </CampoComAjuda>
          <CampoComAjuda rotulo="Ponto à direita do pico de pressão?" porQue="À esquerda do pico de pressão da curva o ventilador fica instável: pulsa, faz ruído e vibra. O ponto de projeto deve ficar à direita do pico.">
            <select className={inp} value={formData.pontoEstavelCurva ?? ''} onChange={set('pontoEstavelCurva')}>
              <option value="">Não verificado</option>
              <option value="sim">Sim, região estável</option>
              <option value="nao">Não, região instável</option>
            </select>
          </CampoComAjuda>
          <CampoComAjuda rotulo="Rendimento no ponto (%)" porQue="Quanto mais perto do rendimento máximo da curva, menor o consumo de energia e o ruído.">
            <input type="number" min="0" max="100" className={inp} value={formData.rendimentoPct ?? ''} onChange={set('rendimentoPct')} />
          </CampoComAjuda>
          <CampoComAjuda rotulo="Rendimento máximo da curva (%)" porQue="Serve de comparação: se o ponto estiver mais de 10 pontos abaixo do máximo, vale testar outro tamanho de ventilador.">
            <input type="number" min="0" max="100" className={inp} value={formData.rendimentoMaxPct ?? ''} onChange={set('rendimentoMaxPct')} />
          </CampoComAjuda>
          <CampoComAjuda rotulo="Velocidade de descarga (m/s)" porQue="Velocidade alta na boca do ventilador gera ruído e perda na conexão com o duto. Em conforto, a referência é até 12 m/s.">
            <input type="number" step="0.1" min="0" className={inp} value={formData.velocidadeDescargaMs ?? ''} onChange={set('velocidadeDescargaMs')} />
          </CampoComAjuda>
          <CampoComAjuda rotulo="Temperatura de operação (°C)" porQue="A temperatura muda a densidade do ar e define materiais, rolamentos e motor. Em exaustão de cozinha ou fumaça ela é decisiva.">
            <input type="number" className={inp} value={formData.temperaturaOperacaoC ?? ''} onChange={set('temperaturaOperacaoC')} placeholder="Ex.: 35" />
          </CampoComAjuda>
          <CampoComAjuda rotulo="Aspiração" porQue="Simples ou dupla aspiração muda o tamanho e o arranjo do ventilador; precisa estar igual em todas as propostas.">
            <select className={inp} value={formData.aspiracao ?? ''} onChange={set('aspiracao')}>
              <option value="">Não definido</option>
              <option value="Simples">Simples</option>
              <option value="Dupla">Dupla</option>
            </select>
          </CampoComAjuda>
          <CampoComAjuda rotulo="Arranjo (AMCA)" porQue="O arranjo define onde ficam motor e mancais em relação ao rotor. Ex.: arranjo 1, 3, 4, 9.">
            <input className={inp} value={formData.arranjo ?? ''} onChange={set('arranjo')} placeholder="Ex.: 3" />
          </CampoComAjuda>
        </div>
        {altitude > 500 && (
          <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">
            Obra a {altitude} m: densidade do ar {Math.round(razaoDensidadeAltitude(altitude) * 100)}% da padrão. Pressão e potência de catálogo (nível do mar) caem na mesma proporção.
          </div>
        )}
      </Bloco>

      <Bloco titulo="Motor, segurança e manutenção">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Check {...props} campo="motorIR3" rotulo="Motor com rendimento IR3 ou superior" />
          <Check {...props} campo="chaveSeccionadoraLocal" rotulo="Chave seccionadora com cadeado junto ao equipamento" />
          {altitude > 500 && <Check {...props} campo="correcaoAltitude" rotulo={`Seleção corrigida para a altitude (${altitude} m)`} />}
          <Check {...props} campo="isoladoresVibracao" rotulo="Isoladores de vibração (coxins ou molas)" />
          <Check {...props} campo="portaInspecao" rotulo="Porta de inspeção" />
          <Check {...props} campo="telaProtecao" rotulo="Tela de proteção na sucção" />
          <Check {...props} campo="contraflanges" rotulo="Contraflanges de sucção e descarga" />
        </div>
      </Bloco>

      {sistema === 'pressurizacao' && (
        <Bloco titulo="Pressurização de escada" cor="indigo" nota="Base: NBR 14880 e IT 13. Valores a validar com a lista de normas da Climapress.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CampoComAjuda rotulo="Número de estágios" porQue="No sistema de 2 estágios a escada fica a 15 Pa o tempo todo e sobe para 50 Pa no alarme. É o mais recomendado.">
              <select className={inp} value={formData.estagios ?? ''} onChange={set('estagios')}>
                <option value="">Não definido</option>
                <option value="1">1 estágio</option>
                <option value="2">2 estágios</option>
              </select>
            </CampoComAjuda>
            {String(formData.estagios) === '2' && (
              <CampoComAjuda rotulo="Pressão no 1º estágio (Pa)" porQue="Referência da IT 13: 15 Pa.">
                <input type="number" className={inp} value={formData.pressaoEstagio1Pa ?? ''} onChange={set('pressaoEstagio1Pa')} placeholder="15" />
              </CampoComAjuda>
            )}
            <CampoComAjuda rotulo="Pressão em emergência (Pa)" porQue="Mínimo 50 Pa para segurar a fumaça e máximo 60 Pa para as portas ainda abrirem.">
              <input type="number" className={inp} value={formData.pressaoEmergenciaPa ?? ''} onChange={set('pressaoEmergenciaPa')} placeholder="50" />
            </CampoComAjuda>
            <CampoComAjuda rotulo="Velocidade nas portas abertas (m/s)" porQue="Com portas abertas, só o ar saindo da escada a pelo menos 1,0 m/s impede a fumaça de entrar.">
              <input type="number" step="0.1" className={inp} value={formData.velocidadePortaMs ?? ''} onChange={set('velocidadePortaMs')} placeholder="1,0" />
            </CampoComAjuda>
            <CampoComAjuda rotulo="Ventilador reserva" porQue="Duplicata: dois ventiladores, cada um com ao menos 50% da vazão e 100% da pressão. N+1: um a mais que o necessário, com reversão automática.">
              <select className={inp} value={formData.reserva ?? ''} onChange={set('reserva')}>
                <option value="">Não definido</option>
                <option value="nao">Sem reserva</option>
                <option value="duplicata">Duplicata</option>
                <option value="N+1">N+1 com reversão automática</option>
              </select>
            </CampoComAjuda>
            <CampoComAjuda rotulo="Alívio de sobrepressão" porQue="Com todas as portas fechadas a pressão passa de 60 Pa; o alívio descarta o excesso para as portas continuarem abrindo.">
              <select className={inp} value={formData.alivio ?? ''} onChange={set('alivio')}>
                <option value="">Não definido</option>
                <option value="nenhum">Nenhum</option>
                <option value="damper de sobrepressão">Damper (registro) de sobrepressão</option>
                <option value="damper motorizado + sensor">Damper motorizado + sensor de pressão</option>
                <option value="inversor + controlador de pressão">Inversor + controlador de pressão</option>
              </select>
            </CampoComAjuda>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Check {...props} campo="filtroMetalicoLavavel" rotulo="Filtro metálico lavável na tomada de ar" />
            <Check {...props} campo="alimentacaoGerador" rotulo="Alimentação por gerador (autonomia mínima 4 h)" />
          </div>
        </Bloco>
      )}

      {sistema === 'extracao_fumaca' && (() => {
        const ex = exigenciaFumaca(formData, obra);
        return (
          <Bloco titulo="Extração de fumaça" cor="rose" nota="Base: IT 15 (controle de fumaça). Valores a validar com a lista de normas da Climapress.">
            <div className="text-xs bg-white border border-rose-200 rounded-xl p-3 text-rose-900">
              <span className="font-bold">Exigência para este ventilador: {ex.tempC} °C por {ex.tempoMin} min.</span>{' '}
              Instrução técnica: {ex.origemIT.tempC} °C / {ex.origemIT.tempoMin} min
              {ex.origemIT.chuveirosInformado ? (ex.origemIT.comChuveiros ? ' (obra com chuveiros automáticos)' : ' (obra sem chuveiros automáticos)') : ' (chuveiros não informados na obra: assumido o caso mais severo)'}.
              Vale a maior entre a instrução técnica e o projeto.
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CampoComAjuda rotulo="Exigência do projeto (°C)" porQue="Se o projetista pediu mais que a instrução técnica (ex.: 200 °C/2 h com chuveiros), informe aqui. O app usa a maior exigência.">
                <input type="number" className={inp} value={formData.exigenciaProjetoTempC ?? ''} onChange={set('exigenciaProjetoTempC')} placeholder="Ex.: 200" />
              </CampoComAjuda>
              <CampoComAjuda rotulo="Exigência do projeto (min)" porQue="Tempo que o ventilador precisa funcionar na temperatura exigida. 2 h = 120 min.">
                <input type="number" className={inp} value={formData.exigenciaProjetoTempoMin ?? ''} onChange={set('exigenciaProjetoTempoMin')} placeholder="Ex.: 120" />
              </CampoComAjuda>
              <CampoComAjuda rotulo="Ventilador resiste a (°C)" porQue="Classe do ventilador conforme certificado do fabricante. Ex.: F200 = 200 °C, F300 = 300 °C, F400 = 400 °C.">
                <input type="number" className={inp} value={formData.resistenciaTempC ?? ''} onChange={set('resistenciaTempC')} />
              </CampoComAjuda>
              <CampoComAjuda rotulo="Por quanto tempo (min)" porQue="Tempo de resistência do certificado na temperatura acima.">
                <input type="number" className={inp} value={formData.resistenciaTempoMin ?? ''} onChange={set('resistenciaTempoMin')} />
              </CampoComAjuda>
              <CampoComAjuda rotulo="Reserva" porQue="Área acima de 1.600 m² ou mais de uma zona de fumaça exige reserva N+1 com reversão automática.">
                <select className={inp} value={formData.reserva ?? ''} onChange={set('reserva')}>
                  <option value="">Não definido</option>
                  <option value="nao">Sem reserva</option>
                  <option value="N+1">N+1 com reversão automática</option>
                </select>
              </CampoComAjuda>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Check {...props} campo="exigeReservaFumaca" rotulo="Área > 1.600 m² ou mais de uma zona de fumaça" />
              <Check {...props} campo="certificadoTemperatura" rotulo="Certificado de ensaio de temperatura exigido na proposta" />
              <Check {...props} campo="vazaoIncluiVazamento" rotulo="Vazão já inclui 25% de vazamento" />
              <Check {...props} campo="protecaoTermicaInibida" rotulo="Proteção térmica não desliga o motor em emergência" />
            </div>
          </Bloco>
        );
      })()}

      {sistema === 'insuflacao_fumaca' && (
        <Bloco titulo="Insuflação de compensação (controle de fumaça)" cor="rose" nota="Base: IT 15 Parte 5.">
          <CampoComAjuda rotulo="Velocidade nas aberturas de insuflação (m/s)" porQue="Acima de 5 m/s o ar que entra mistura a camada de fumaça e a traz para baixo. A vazão deve ser da ordem de 60% da extração.">
            <input type="number" step="0.1" className={inp} value={formData.velocidadeInsuflacaoMs ?? ''} onChange={set('velocidadeInsuflacaoMs')} />
          </CampoComAjuda>
        </Bloco>
      )}
    </div>
  );
}
