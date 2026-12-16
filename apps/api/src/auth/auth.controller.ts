import type {
  AuthenticatedUser,
  AuthSessionResponse,
  LogoutResponse,
  RefreshTokenResponse,
} from '@cadence/shared-types';
import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { AuthSessionResponseDto, AuthTokensDto, LogoutResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user account and issue auth tokens' })
  @ApiCreatedResponse({
    description: 'Account created and session tokens issued',
    type: AuthSessionResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  async register(@Body() dto: RegisterDto): Promise<AuthSessionResponse> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with email and password' })
  @ApiOkResponse({
    description: 'Authentication succeeded and session tokens issued',
    type: AuthSessionResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  async login(@Body() dto: LoginDto): Promise<AuthSessionResponse> {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a fresh token pair' })
  @ApiOkResponse({
    description: 'Fresh access and refresh tokens issued',
    type: AuthTokensDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiUnauthorizedResponse({ description: 'Refresh token is invalid, expired, or revoked' })
  async refresh(@Body() dto: RefreshTokenDto): Promise<RefreshTokenResponse> {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke current refresh token or all active user sessions' })
  @ApiOkResponse({
    description: 'Session refresh token(s) revoked',
    type: LogoutResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Neither refreshToken nor Bearer token was supplied' })
  @ApiUnauthorizedResponse({
    description: 'Invalid Bearer token or unauthorized all-sessions revoke',
  })
  async logout(
    @Body() dto: LogoutDto,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<LogoutResponse> {
    return this.authService.logout(dto, user);
  }
}
