import { Body, Controller, Get, Inject, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { Equipamento } from '@lumini/domain';

import { AuthGuard, Papeis, Usuario } from '../auth/auth.guard';
import type { UsuarioAutenticado } from '../auth/auth.service';
import { AdminService } from './admin.service';
import { lerFiltroPropostas } from './filtroPropostas';

/** Rotas do painel web — só para o papel Gestor (RNF06). */
@Controller('admin')
@UseGuards(AuthGuard)
@Papeis('Gestor')
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Get('resumo')
  resumo(@Usuario() u: UsuarioAutenticado) {
    return this.admin.resumo(u);
  }

  /** SCRUM-92 (RF22) — ?status=A,B &tecnico= &de=AAAA-MM-DD &ate= &busca= &ordenar= &direcao=asc|desc */
  @Get('propostas')
  propostas(@Usuario() u: UsuarioAutenticado, @Query() query: Record<string, unknown>) {
    return this.admin.listarPropostas(u, lerFiltroPropostas(query));
  }

  /** SCRUM-93 (RF21) — métricas do funil no período/técnico (?de= &ate= &tecnico=). */
  @Get('metricas')
  metricas(@Usuario() u: UsuarioAutenticado, @Query() query: Record<string, unknown>) {
    return this.admin.metricas(u, lerFiltroPropostas(query));
  }

  @Get('propostas/:id')
  proposta(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Query('versao') versao?: string) {
    return this.admin.detalheProposta(u, id, versao ? Number(versao) : undefined);
  }

  /** SCRUM-90 — versões da proposta (a atual e as anteriores guardadas). */
  @Get('propostas/:id/versoes')
  versoes(@Usuario() u: UsuarioAutenticado, @Param('id') id: string) {
    return this.admin.versoesProposta(u, id);
  }

  @Post('propostas/:id/status')
  mudarStatus(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Body() corpo: { status?: unknown }) {
    return this.admin.mudarStatus(u, id, corpo?.status);
  }

  /** SCRUM-419 — Editor de Proposta (itens, desconto, nova versão). */
  @Put('propostas/:id')
  editarProposta(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Body() corpo: Record<string, unknown>) {
    return this.admin.editarProposta(u, id, corpo ?? {});
  }

  /** SCRUM-433 — parâmetros comerciais da empresa. */
  @Get('parametros')
  parametros(@Usuario() u: UsuarioAutenticado) {
    return this.admin.parametros(u);
  }

  @Put('parametros')
  salvarParametros(@Usuario() u: UsuarioAutenticado, @Body() corpo: Record<string, unknown>) {
    return this.admin.salvarParametros(u, corpo ?? {});
  }

  @Get('equipamentos')
  equipamentos(@Usuario() u: UsuarioAutenticado) {
    return this.admin.listarEquipamentos(u);
  }

  @Post('equipamentos')
  criarEquipamento(@Usuario() u: UsuarioAutenticado, @Body() corpo: Partial<Equipamento>) {
    return this.admin.salvarEquipamento(u, corpo ?? {});
  }

  @Put('equipamentos/:id')
  editarEquipamento(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Body() corpo: Partial<Equipamento>) {
    return this.admin.salvarEquipamento(u, corpo ?? {}, id);
  }

  @Get('usuarios')
  usuarios(@Usuario() u: UsuarioAutenticado) {
    return this.admin.listarUsuarios(u);
  }

  @Post('usuarios')
  criarUsuario(@Usuario() u: UsuarioAutenticado, @Body() corpo: Record<string, unknown>) {
    return this.admin.criarUsuario(u, corpo ?? {});
  }

  @Patch('usuarios/:id')
  ativarUsuario(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Body() corpo: { ativo?: unknown }) {
    return this.admin.definirAtivo(u, id, corpo?.ativo);
  }

  @Get('plano')
  plano(@Usuario() u: UsuarioAutenticado) {
    return this.admin.plano(u);
  }

  /** SCRUM-94 — contratar upgrade (cobrança simulada): { "plano": "Mensal" | "Anual" }. */
  @Post('plano/upgrade')
  contratarPlano(@Usuario() u: UsuarioAutenticado, @Body() corpo: { plano?: unknown }) {
    return this.admin.contratarPlano(u, corpo ?? {});
  }

  /** SCRUM-94 — resolver o pedido de um técnico: { "status": "Atendida" | "Recusada" }. */
  @Post('plano/solicitacoes/:id')
  resolverSolicitacao(@Usuario() u: UsuarioAutenticado, @Param('id') id: string, @Body() corpo: { status?: unknown }) {
    return this.admin.resolverSolicitacao(u, id, corpo?.status);
  }

  @Get('sincronizacoes')
  sincronizacoes(@Usuario() u: UsuarioAutenticado) {
    return this.admin.sincronizacoes(u);
  }
}
