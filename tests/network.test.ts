import { describe, expect, it } from 'vitest'
import { findLanAddress, isThisMac } from '../server/network.ts'

const ipv4 = (address: string, internal = false) =>
  [{ address, internal, family: 'IPv4', netmask: '', mac: '', cidr: null }] as never

describe('isThisMac', () => {
  it.each(['127.0.0.1', '::1', '::ffff:127.0.0.1'])('wpuszcza %s', (ip) =>
    expect(isThisMac(ip)).toBe(true),
  )
  it.each(['192.168.1.20', '::ffff:192.168.1.20', '10.0.0.127', undefined])('odrzuca %s', (ip) =>
    expect(isThisMac(ip)).toBe(false),
  )
})

describe('findLanAddress', () => {
  it('woli Wi-Fi od VPN i pomija localhost', () => {
    expect(
      findLanAddress({
        lo0: ipv4('127.0.0.1', true),
        utun3: ipv4('10.8.0.2'),
        bridge100: ipv4('192.168.2.1'),
        en0: ipv4('192.168.55.108'),
      }),
    ).toBe('192.168.55.108')
  })
  it('zwraca null bez sieci', () => expect(findLanAddress({ lo0: ipv4('127.0.0.1', true) })).toBeNull())
})
