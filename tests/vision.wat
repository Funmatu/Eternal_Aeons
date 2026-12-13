;; One page per 256x256 mask, visibility followed by exploration.
;; Regenerate the inline payload with wasmtime.wat2wasm and base64.
(module
 (memory (export "memory") 2)
 (func (export "stamp") (param $x f64) (param $z f64) (param $rr f64) (param $j i32) (param $end i32)
  (local $d f64) (local $w f64) (local $l i32) (local $n i32) (local $p i32)
  (block $done (loop $row
   (br_if $done (i32.gt_s (local.get $j) (local.get $end)))
   (local.set $d (f64.sub (f64.convert_i32_s (local.get $j)) (local.get $z)))
   (local.set $w (f64.sub (local.get $rr) (f64.mul (local.get $d) (local.get $d))))
   (if (f64.ge (local.get $w) (f64.const 0)) (then
    (local.set $w (f64.sqrt (local.get $w)))
    (local.set $l (i32.trunc_f64_s (f64.max (f64.const 0) (f64.ceil (f64.sub (local.get $x) (local.get $w))))))
    (local.set $n (i32.sub (i32.trunc_f64_s (f64.min (f64.const 256) (f64.add (f64.const 1) (f64.floor (f64.add (local.get $x) (local.get $w)))))) (local.get $l)))
    (if (i32.gt_s (local.get $n) (i32.const 0)) (then
     (local.set $p (i32.add (i32.shl (local.get $j) (i32.const 8)) (local.get $l)))
     (memory.fill (local.get $p) (i32.const 1) (local.get $n))
     (memory.fill (i32.add (local.get $p) (i32.const 65536)) (i32.const 1) (local.get $n))))))
   (local.set $j (i32.add (local.get $j) (i32.const 1)))
   (br $row)))))
