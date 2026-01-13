// src/ia/ia.controller.ts  ← CÓPIA Y PEGA ESTO
import { Controller, Post, Body } from '@nestjs/common';
import { IaService } from './ia.service';
import { ChatDto } from './dto/chat.dto';

@Controller('ia')
export class IaController {
  constructor(private readonly iaService: IaService) {}

  @Post('chat')
  async chat(
    @Body()
    body: {
      message: string;
      history?: any[];
      lat?: number;
      lng?: number;
    },
  ) {
    return this.iaService.chat(
      body.message,
      body.history || [],
      body.lat && body.lng ? { lat: body.lat, lng: body.lng } : undefined,
    );
  }
}
