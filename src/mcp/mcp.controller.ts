// src/mcp/mcp.controller.ts
import { Controller, Post, Body } from '@nestjs/common';
import { LocationService } from '../location/location.service';
import { ProductsService } from '../products/products.service';

@Controller('mcp')
export class McpController {
  constructor(
    private readonly locationService: LocationService,
    private readonly productsService: ProductsService,
  ) {}

  @Post('tools')
  getTools() {
    return {
      tools: [
        {
          name: 'buscar_cp',
          description:
            'Obtiene estado, municipio, colonias y coordenadas exactas de un código postal mexicano',
          input_schema: {
            type: 'object',
            properties: {
              cp: {
                type: 'string',
                description: 'Código postal de 5 dígitos (ej: 68000)',
              },
            },
            required: ['cp'],
          },
        },
        {
          name: 'listar_categorias',
          description:
            'Devuelve todas las categorías que tienen productos disponibles en stock',
          input_schema: {
            type: 'object',
            properties: {},
            required: [],
          },
        },
        {
          name: 'buscar_por_categoria',
          description:
            'Busca productos disponibles (con stock > 0) de una categoría específica',
          input_schema: {
            type: 'object',
            properties: {
              categoria: {
                type: 'string',
                description:
                  'Nombre exacto de la categoría (ej: Textiles, Alebrijes)',
              },
            },
            required: ['categoria'],
          },
        },
        {
          name: 'buscar_cercanos',
          description:
            'Encuentra productos disponibles cerca de un código postal (radio 50 km)',
          input_schema: {
            type: 'object',
            properties: {
              cp: {
                type: 'string',
                description: 'Código postal del usuario (ej: 82000)',
              },
            },
            required: ['cp'],
          },
        },
        // Dentro de getTools() → agrega esta herramienta
        {
          name: 'buscar_cp_por_texto',
          description:
            'Busca códigos postales reales a partir de texto como colonia, municipio o estado (ej: Coyoacán, Oaxaca, Guadalajara)',
          input_schema: {
            type: 'object',
            properties: { texto: { type: 'string' } },
            required: ['texto'],
          },
        },
      ],
    };
  }

  // 2. Groq dice: "ejecuta esta herramienta"
  @Post('execute')
  async execute(@Body() body: { name: string; input: any }) {
    try {
      switch (body.name) {
        case 'buscar_cp':
          return await this.locationService.getLocationByCp(body.input.cp);

        case 'listar_categorias':
          const categorias =
            await this.productsService.getCategoriasDisponibles();
          return { categorias };

        case 'buscar_por_categoria':
          const productosCat = await this.productsService.findByCategory(
            body.input.categoria,
          );
          const disponiblesCat = productosCat.filter((p) => p.stock > 0);
          return { productos: disponiblesCat };
        case 'buscar_cp_por_texto':
          // Esta función ya la tienes en LocationService o puedes hacerla rápida
          const resultados = await this.locationService.buscarCpPorTexto(
            body.input.texto,
          );
          return {
            // Devuelve los 5 mejores resultados
            sugerencias: resultados.slice(0, 5).map((r) => ({
              cp: r.cp,
              colonia: r.colonia,
              municipio: r.municipio,
              estado: r.estado,
            })),
          };

        case 'buscar_cercanos':
          // USA LA FUNCIÓN SEGURA (nueva)
          const ubicacion = await this.locationService.getLocationByCpSafe(
            body.input.cp,
          );
          const cercanos = await this.productsService.findNearby(
            ubicacion.lat,
            ubicacion.lng,
            40,
          );

          return {
            ubicacion: {
              cp: body.input.cp,
              municipio: ubicacion.municipio,
              estado: ubicacion.estado,
              cp_valido: ubicacion.cp_valido,
            },
            productos_cercanos: cercanos.length ? cercanos : [],
          };

        default:
          throw new Error(`Herramienta no reconocida: ${body.name}`);
      }
    } catch (error: any) {
      console.error('Error en MCP execute:', error.message);
      throw new Error('Error interno al ejecutar la herramienta');
    }
  }
}
