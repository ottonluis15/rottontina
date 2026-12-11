import {test,expect,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const botao=(p:Page,name:string)=>p.getByRole('button',{name,exact:true}).first();
const abrir=async(p:Page,name:string)=>{await p.locator('nav').getByRole('button',{name,exact:true}).first().click()};
test.beforeEach(async({page})=>{await page.goto('/');await expect(page.locator('.data-table')).toBeVisible()});

test('compromisso aparece no calendário, vai à lixeira e pode ser restaurado',async({page:p})=>{
 await botao(p,'Calendário').click();
 await p.locator('.calendar-day:not(.outside)').first().click();
 const modal=p.getByRole('dialog');
 await modal.getByPlaceholder('Digite...').first().fill('Feira de ciências');
 await botao(p,'Concluir').click();
 const evento=p.locator('.calendar-event-chip').filter({hasText:'Feira de ciências'});
 await expect(evento).toBeVisible();
 await evento.click();
 await modal.getByRole('button',{name:'Excluir item'}).click();
 await botao(p,'Mover para Lixeira').click();
 await expect(evento).toHaveCount(0);
 await p.getByRole('button',{name:/^Lixeira/}).first().click();
 await expect(p.getByText('Feira de ciências',{exact:true}).first()).toBeVisible();
 await botao(p,'Restaurar').click();
 await abrir(p,'Página Inicial');
 await botao(p,'Calendário').click();
 await expect(evento).toBeVisible();
});
test('planejamento materializa recorrência na semana seguinte',async({page:p})=>{
 await abrir(p,'Planejamento semanal');
 await p.getByTitle('Repetir esta tarefa toda semana').first().click();
 await p.getByPlaceholder('Ex.: Revisar finanças, Estudar inglês, Treino...').fill('Estudar álgebra');
 await botao(p,'Criar recorrência semanal').click();
 await p.getByRole('dialog').getByLabel('Fechar').click();
 await p.getByLabel('Próxima semana').click();
 await expect(p.locator('.task-text').first()).toHaveValue('Estudar álgebra');
});
test('rotina salva uma atividade na célula escolhida',async({page:p})=>{
 await abrir(p,'Hábitos');const cell=p.locator('.routine-notion-cell').first();
 await cell.click();await p.getByPlaceholder('Atividade neste horário...').fill('Alongamento');
 await abrir(p,'Diário');await abrir(p,'Hábitos');await expect(cell).toContainText('Alongamento');
});
test('diário preserva título, humor e energia',async({page:p})=>{
 await abrir(p,'Diário');await botao(p,'Página de hoje').click();const title=p.getByPlaceholder('Título do dia (opcional)...');
 await title.fill('Registro de hoje');await p.locator('.rating-btn:not(.energy)').nth(3).click();
 await p.locator('.rating-btn.energy').nth(2).click();
 await abrir(p,'Hábitos');await abrir(p,'Diário');
 await expect(title).toHaveValue('Registro de hoje');
 await expect(p.locator('.rating-btn.active:not(.energy)')).toContainText('4');
 await expect(p.locator('.rating-btn.energy.active')).toContainText('3');
});
async function calcular(p:Page){
 await abrir(p,'Calculadora mensal');
 await p.getByPlaceholder(/^Ex.: Salário/).fill('Bolsa E2E');
 await p.getByPlaceholder('Ex.: 1.250,00').fill('120,50');
 await botao(p,'Adicionar Renda').click();await expect(p.getByText('Bolsa E2E',{exact:true})).toBeVisible();
}
test('calculadora mantém a renda no mês de origem',async({page:p})=>{
 await calcular(p);await expect(p.locator('.finance-summary-grid')).toContainText('120,50');
 await p.getByTitle('Mês anterior').click();await expect(p.getByText('Bolsa E2E',{exact:true})).toHaveCount(0);
});
test('exporta ZIP e restaura em outro perfil',async({page:p,browser,baseURL})=>{
 await calcular(p);await p.getByTitle('Abrir Configurações').click();
 const download=p.waitForEvent('download');await botao(p,'Exportar backup (.zip)').click();
 const zip=await download;const bytes=await readFile((await zip.path())!);
 const context=await browser.newContext({baseURL});try{
 const novo=await context.newPage();await novo.goto('/');await novo.getByTitle('Abrir Configurações').click();
 await novo.locator('input[accept*=".zip"]').setInputFiles({name:zip.suggestedFilename(),mimeType:'application/zip',buffer:bytes});
 await botao(novo,'Confirmar e mesclar').click();await botao(novo,'Mesclar dados').click();
 await abrir(novo,'Calculadora mensal');await expect(novo.getByText('Bolsa E2E',{exact:true})).toBeVisible();
 }finally{await context.close()}
});
