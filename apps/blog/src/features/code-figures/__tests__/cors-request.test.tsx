import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PAGE_ORIGIN, sendRequest, type CorsSettings } from '../lib/cors-request';
import { CorsRequest } from '../ui/cors-request';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string>) =>
    values ? `${key} ${Object.values(values).join(' ')}` : key,
}));

const send = (settings: Partial<CorsSettings>) =>
  sendRequest({ request: 'get', withCookies: false, allowOrigin: null, allowCredentials: false, ...settings });

describe('sendRequest', () => {
  it.each([
    ['get', false],
    ['form', false],
    ['json', true],
    ['delete', true],
  ] as const)('should decide whether %s asks with OPTIONS first', (request, hasPreflight) => {
    expect(send({ request }).hasPreflight).toBe(hasPreflight);
  });

  it.each([
    [{ allowOrigin: null }, 'noOrigin'],
    [{ allowOrigin: '*' }, null],
    [{ allowOrigin: PAGE_ORIGIN }, null],
    [{ withCookies: true, allowOrigin: '*', allowCredentials: true }, 'wildcard'],
    [{ withCookies: true, allowOrigin: PAGE_ORIGIN }, 'noCredentials'],
    [{ withCookies: true, allowOrigin: PAGE_ORIGIN, allowCredentials: true }, null],
  ] as const)('should check the response headers %j', (settings, error) => {
    expect(send(settings).error).toBe(error);
  });

  it('should hold back only the requests whose preflight is rejected', () => {
    expect(send({ request: 'form' }).isSent).toBe(true);
    expect(send({ request: 'json' }).isSent).toBe(false);
    expect(send({ request: 'json', allowOrigin: '*' }).isSent).toBe(true);
  });
});

describe('CorsRequest', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
  const getTrips = () => screen.getAllByRole('listitem').map(item => item.textContent);
  /** [JS가 읽었나, 서버에서 실행됐나] */
  const getAnswers = () => screen.getAllByRole('definition').map(answer => answer.textContent);

  it('should show that a blocked simple request still ran on the server', async () => {
    render(<CorsRequest />);
    expect(getTrips()).toEqual(['noPreflight', 'POSTblocked200']);
    expect(getAnswers()).toEqual(['no', 'yes']);
    expect(screen.getByText('why.noOrigin why.unread')).toBeInTheDocument();

    await click('POST JSON');
    expect(screen.getByRole('button', { name: 'POST JSON' })).toHaveAttribute('aria-pressed', 'true');
    expect(getTrips()).toEqual(['OPTIONSblocked204', 'notSent POST']);
    expect(getAnswers()).toEqual(['no', 'no']);
    expect(screen.getByText('why.noOrigin why.unsent')).toBeInTheDocument();
  });

  it('should pass with cookies only when the server allows this origin and credentials', async () => {
    render(<CorsRequest />);
    await click('DELETE');
    await click('*');
    expect(getTrips()).toEqual(['OPTIONSpassed204', 'DELETEpassed200']);

    await userEvent.click(screen.getByRole('switch', { name: 'cookies' }));
    expect(getAnswers()).toEqual(['no', 'no']);

    await click(PAGE_ORIGIN);
    expect(screen.getByText('why.noCredentials why.unsent')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'Access-Control-Allow-Credentials: true' }));
    expect(getAnswers()).toEqual(['yes', 'yes']);
    expect(screen.getByText('why.ok')).toBeInTheDocument();
  });
});
