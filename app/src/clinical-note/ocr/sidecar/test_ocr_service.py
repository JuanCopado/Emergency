import unittest
import ocr_service as svc

class GuardTests(unittest.TestCase):
    def test_sniff_by_magic_bytes_not_by_name(self):
        self.assertEqual(svc.sniff(b'%PDF-1.7 ...'), 'pdf')
        self.assertEqual(svc.sniff(b'\x89PNG\r\n\x1a\nxxxx'), 'png')
        self.assertEqual(svc.sniff(b'\xff\xd8\xff\xe0xxxxxxxxxxxx'), 'jpg')
        self.assertEqual(svc.sniff(b'II*\x00xxxx'), 'tif')
        self.assertEqual(svc.sniff(b'RIFF\x00\x00\x00\x00WEBPVP8 '), 'webp')
        for bad in (b'MZ\x90\x00', b'<html>', b'hola', b'', b'#!/bin/sh'):
            self.assertIsNone(svc.sniff(bad))
    def test_host_must_be_loopback(self):
        for ok in ('127.0.0.1:8768', 'localhost:5173', '[::1]:8768', '127.0.0.1'):
            self.assertTrue(svc.host_allowed(ok), ok)
        for bad in (None, '', 'evil.example', '127.0.0.1.evil.example', 'localhost.evil.example:80', '192.168.1.5:8768', '0.0.0.0:8768'):
            self.assertFalse(svc.host_allowed(bad), bad)
    def test_origin_must_be_loopback_when_present(self):
        for ok in (None, '', 'http://127.0.0.1:5173', 'http://localhost:4173', 'https://localhost'):
            self.assertTrue(svc.origin_allowed(ok), ok)
        for bad in ('https://evil.example', 'http://127.0.0.1.evil.example', 'null', 'http://192.168.1.5:5173'):
            self.assertFalse(svc.origin_allowed(bad), bad)
    def test_arabic_and_hindi_are_not_offered(self):
        self.assertNotIn('ar', svc.SUPPORTED); self.assertNotIn('hi', svc.SUPPORTED)
        self.assertIn('es', svc.SUPPORTED)

if __name__ == '__main__':
    unittest.main()
