/// Inspect the first twelve bytes of a file without trusting its extension.
#[no_mangle]
pub extern "C" fn classify(a: u32, b: u32, c: u32, len: u32) -> u32 {
    let x = a.to_le_bytes();
    let y = b.to_le_bytes();
    let z = c.to_le_bytes();
    if len >= 8 && x == [137, 80, 78, 71] && y == [13, 10, 26, 10] { 1 }
    else if len >= 3 && x[..3] == [255, 216, 255] { 2 }
    else if len >= 6 && x == *b"GIF8" && (y[..2] == *b"7a" || y[..2] == *b"9a") { 3 }
    else if len >= 12 && x == *b"RIFF" && z == *b"WEBP" { 4 }
    else if len >= 5 && x == *b"%PDF" && y[0] == b'-' { 5 }
    else if len >= 4 && (x == [80,75,3,4] || x == [80,75,5,6] || x == [80,75,7,8]) { 6 }
    else { 0 }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn kind(bytes: &[u8]) -> u32 {
        let mut h = [0;12]; let n = bytes.len().min(12);
        h[..n].copy_from_slice(&bytes[..n]);
        classify(u32::from_le_bytes(h[0..4].try_into().unwrap()), u32::from_le_bytes(h[4..8].try_into().unwrap()), u32::from_le_bytes(h[8..12].try_into().unwrap()), n as u32)
    }
    #[test] fn signatures() {
        assert_eq!(kind(b"\x89PNG\r\n\x1a\n"),1);
        assert_eq!(kind(b"\xff\xd8\xff"),2);
        assert_eq!(kind(b"GIF89a"),3);
        assert_eq!(kind(b"RIFF0000WEBP"),4);
        assert_eq!(kind(b"%PDF-1.7"),5);
        assert_eq!(kind(b"PK\x03\x04"),6);
        assert_eq!(kind(b"GIF8"),0);
        assert_eq!(kind(b"hello"),0);
        assert_eq!(kind(b""),0);
    }
}
