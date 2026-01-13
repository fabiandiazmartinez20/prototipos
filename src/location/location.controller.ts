import {
  Controller,
  Post,
  Body,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { LocationService } from './location.service';

@Controller('location')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @Post('cp')
  async getByCp(@Body('cp') cp: string) {
    if (!cp || cp.length !== 5 || !/^\d+$/.test(cp)) {
      throw new BadRequestException('CP inválido');
    }
    return this.locationService.getLocationByCp(cp);
  }
}
