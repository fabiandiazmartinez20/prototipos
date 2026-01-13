// src/ia/ia.service.ts
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import Groq from 'groq-sdk';
import { firstValueFrom } from 'rxjs';
import { ProductsService } from '../products/products.service';

@Injectable()
export class IaService {
  private groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

  constructor(
    private httpService: HttpService,
    private productsService: ProductsService,
  ) {}

  async chat(
    message: string,
    history: any[] = [],
    userLocation?: { lat: number; lng: number; accuracy?: number },
  ) {
    const msgLower = message.toLowerCase().trim();

    // SALUDO INICIAL
    if (/(^|\s)(hola|buenos|buenas|qué tal|hey|saludos|alo)/i.test(message)) {
      return {
        response:
          '¡Hola! Bienvenid@ a Raícez México, el hogar de productos 100% mexicanos. ¿En qué te ayudo hoy?',
        updatedHistory: [
          ...history,
          { role: 'user', content: message },
          {
            role: 'assistant',
            content:
              '¡Hola! Bienvenid@ a Raícez México, el hogar de las artesanías 100% mexicanas hechas a mano. ¿En qué te ayudo hoy?',
          },
        ],
      };
    }
    // GEOLOCALIZACIÓN REAL DEL NAVEGADOR (EL BLOQUE QUE FALTABA)
    if (userLocation?.lat && userLocation?.lng) {
      console.log('¡USUARIO CON UBICACIÓN REAL!', userLocation);

      // Buscamos productos cerca de donde está el usuario ahorita
      const cercanos = await this.productsService.findNearby(
        userLocation.lat,
        userLocation.lng,
        100, // 100 km para que siempre encuentre algo
      );
      const precisionText = userLocation.accuracy
        ? `±${Math.round(userLocation.accuracy)}m`
        : 'aproximada';

      if (cercanos.length === 0) {
        return {
          response: `¡Te encontré con una precisión de ${precisionText}! Pero por ahora no tenemos artesanos muy cerca de donde estás. ¿Quieres ver lo más cercano en todo México?`,
          updatedHistory: [
            ...history,
            { role: 'user', content: message },
            { role: 'assistant', content: '¡Te encontré!...' },
          ],
        };
      }

      const mapa = {
        centro: { lat: userLocation.lat, lng: userLocation.lng },
        accuracy: userLocation.accuracy || null, // ← PARA EL CÍRCULO AZUL EN EL MAPA
        pines: cercanos.map((p: any) => ({
          lat: parseFloat(p.lat),
          lng: parseFloat(p.lng),
          titulo: p.title.charAt(0).toUpperCase() + p.title.slice(1),
          precio: Number(p.price).toLocaleString('es-MX'),
          unidad: p.unit || '',
          distancia: p.distancia ? p.distancia.toFixed(1) : null,
          imagen: p.images?.[0]
            ? `http://localhost:3000${p.images[0]}`
            : '/assets/no-image.png',
          colonia: p.colonia,
          municipio: p.municipio,
        })),
      };

      const respuesta =
        `¡Te encontré! Encontré ${cercanos.length} producto${cercanos.length > 1 ? 's' : ''} cerca de donde estás ahorita:\n\n` +
        cercanos
          .slice(0, 5)
          .map(
            (p) =>
              `• **${p.title.charAt(0).toUpperCase() + p.title.slice(1)}**\n  $${Number(p.price).toLocaleString('es-MX')} MXN${p.unit ? ` / ${p.unit}` : ''}\n  ${p.colonia}, ${p.municipio}${p.distancia ? ` · ${p.distancia.toFixed(1)} km de ti` : ''}`,
          )
          .join('\n\n') +
        (cercanos.length > 5 ? '\n\n...y más en el mapa ↓' : '');

      return {
        response: respuesta,
        mapa,
        updatedHistory: [
          ...history,
          { role: 'user', content: message },
          { role: 'assistant', content: respuesta },
        ],
      };
    }
    try {
      const completion = await this.groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: `Eres Raícez AI, el asistente oficial del marketplace de productos mexicanos.
REGLAS DE ORO (NUNCA ROMPER):
1. Habla español mexicano, cálido, cercano y con sabor.
2. NUNCA inventes productos, precios ni ubicaciones.
3. Si dice "productos cerca", "cerca de mí", "en mi zona" → responde: "¡Perfecto! Dime tu código postal para hacer una busqueda mas profunda y te busco lo más cercano."
4. Si dice "qué productos tienen", "todo", "todos" → responde: "¡Tenemos muchos! Para no saturarte, te muestro las categorías disponibles. ¿Quieres verlas?"
5. Si dice "sí", "muéstrame", "categorías", "ok" → usa la herramienta "listar_categorias"
6. Solo cuando tenga un CP de 5 dígitos → usa "buscar_cercanos"
7. Si no hay productos cerca → responde: "Lo siento, por ahora no tenemos artesanos registrados en esa zona, pero estamos creciendo todos los días. ¿Quieres ver todo el catálogo o alguna categoría?"
8. Usa máximo 1 emoji por mensaje.
9. Nunca menciones nombres de funciones ni jerga técnica.`,
          },
          ...history,
          { role: 'user', content: message },
        ],
        temperature: 0.6,
        max_tokens: 1000,
        tools: [
          {
            type: 'function',
            function: {
              name: 'listar_categorias',
              description: 'Devuelve las categorías con productos en stock',
              parameters: { type: 'object', properties: {}, required: [] },
            },
          },
          {
            type: 'function',
            function: {
              name: 'buscar_cercanos',
              description:
                'Busca productos reales cerca de un CP (radio 50 km)',
              parameters: {
                type: 'object',
                properties: { cp: { type: 'string' } },
                required: ['cp'],
              },
            },
          },
        ],
        tool_choice: 'auto',
      });

      const msg = completion.choices[0]?.message;

      // SI USA HERRAMIENTA → NOSOTROS DAMOS LA RESPUESTA DIRECTA (más rápido y controlado)
      if (msg?.tool_calls?.length) {
        const toolCall = msg.tool_calls[0];
        const args = JSON.parse(toolCall.function.arguments || '{}');
        console.log('MCP → Ejecutando:', toolCall.function.name, args);

        const mcpRes = await firstValueFrom(
          this.httpService.post('http://localhost:3000/mcp/execute', {
            name: toolCall.function.name,
            input: args,
          }),
        );

        const result = mcpRes.data;
        console.log('MCP → Resultado:', result);

        let respuesta = '';

        let mapa: {
          centro: { lat: number; lng: number };
          pines: Array<{
            lat: number;
            lng: number;
            titulo: string;
            precio: string;
            unidad: string;
            distancia: string | null;
            imagen: string;
            colonia: string;
            municipio: string;
          }>;
        } | null = null;

        // LISTAR CATEGORÍAS
        if (toolCall.function.name === 'listar_categorias') {
          const cats = result.categorias || [];
          respuesta = cats.length
            ? `¡Claro! Estas son las categorías que tenemos disponibles:\n\n${cats
                .map((c: string) => `• ${c}`)
                .join('\n')}\n\n¿Cuál te gustaría ver?`
            : 'Por ahora no hay categorías disponibles, pero pronto tendremos más.';
        }

        // BUSCAR CERCANOS → CON MAPA INCLUIDO
        if (toolCall.function.name === 'buscar_cercanos') {
          const prods = result.productos_cercanos || [];
          const ubic = result.ubicacion;

          if (prods.length === 0) {
            respuesta =
              'Lo siento, por ahora no tenemos artesanos registrados en esa zona, pero estamos creciendo todos los días. ¿Quieres ver todo el catálogo o alguna categoría?';
          } else {
            mapa = {
              centro: { lat: ubic.lat || 23.6345, lng: ubic.lng || -102.5528 },
              pines: prods.map((p: any) => ({
                lat: parseFloat(p.lat),
                lng: parseFloat(p.lng),
                titulo: p.title.charAt(0).toUpperCase() + p.title.slice(1),
                precio: Number(p.price).toLocaleString('es-MX'),
                unidad: p.unit || '',
                distancia: p.distancia ? p.distancia.toFixed(1) : null,
                imagen:
                  p.images && p.images.length > 0
                    ? `http://localhost:3000${p.images[0]}` // ← URL completa del backend
                    : '/assets/no-image.png',
                colonia: p.colonia,
                municipio: p.municipio,
              })),
            };

            respuesta =
              `¡Perfecto! Encontré ${prods.length} producto${prods.length > 1 ? 's' : ''} cerca del CP ${ubic.cp} (${ubic.municipio}, ${ubic.estado}):\n\n` +
              prods
                .slice(0, 5)
                .map(
                  (p: any) =>
                    `• **${p.title.charAt(0).toUpperCase() + p.title.slice(1)}**\n  $${Number(p.price).toLocaleString('es-MX')} MXN${p.unit ? ` / ${p.unit}` : ''}\n  ${p.colonia}, ${p.municipio}${p.distancia ? ` · ${p.distancia.toFixed(1)} km` : ''}`,
                )
                .join('\n\n') +
              (prods.length > 5 ? '\n\n...y más en el mapa ↓' : '');
          }
        }

        return {
          response: respuesta,
          mapa, // ← LLEGA AL FRONTEND
          updatedHistory: [
            ...history,
            { role: 'user', content: message },
            { role: 'assistant', content: respuesta },
          ],
        };
      }

      // RESPUESTA NORMAL (sin herramienta)
      return {
        response: msg?.content || '¿En qué te puedo ayudar?',
        updatedHistory: [...history, { role: 'user', content: message }, msg],
      };
    } catch (error: any) {
      console.error('Error en chat:', error.message);
      return {
        response:
          'Estoy un poquito lento ahorita, intenta de nuevo en unos segundos.',
        updatedHistory: history,
      };
    }
  }
}
