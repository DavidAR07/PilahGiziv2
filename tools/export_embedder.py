"""Ekspor MobileNetV3-Small (timm, bobot ImageNet, Apache-2.0) menjadi model embedding ONNX.

Input : float32 [N,3,224,224], piksel RGB 0..1
Output: float32 [N,1024], vektor ternormalisasi L2 (cosine similarity = dot product)
Normalisasi mean/std ImageNet sudah berada di dalam graf, sehingga browser cukup
membagi piksel dengan 255.

Pakai: python export_embedder.py BOBOT.pth KELUARAN.onnx
"""
import sys, hashlib, json
import torch, timm
import numpy as np
import onnxruntime as ort

EXPECTED_SHA256_PREFIX = "266a294c"  # sesuai nama file rilis timm


class Embedder(torch.nn.Module):
    def __init__(self, net):
        super().__init__()
        self.net = net
        self.register_buffer("mean", torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1))
        self.register_buffer("std", torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1))

    def forward(self, x):
        x = (x - self.mean) / self.std
        f = self.net.forward_head(self.net.forward_features(x), pre_logits=True)
        return torch.nn.functional.normalize(f, dim=1)


def main(src, dst):
    digest = hashlib.sha256(open(src, "rb").read()).hexdigest()
    if not digest.startswith(EXPECTED_SHA256_PREFIX):
        sys.exit(f"Hash bobot tidak cocok: {digest}")
    net = timm.create_model("mobilenetv3_small_100", pretrained=False, num_classes=1000)
    net.load_state_dict(torch.load(src, map_location="cpu"))
    model = Embedder(net).eval()
    dummy = torch.rand(1, 3, 224, 224)
    torch.onnx.export(model, (dummy,), dst, input_names=["image"], output_names=["embedding"],
                      dynamic_axes={"image": {0: "n"}, "embedding": {0: "n"}}, opset_version=17, dynamo=False)
    # Verifikasi: hasil ONNX harus sama dengan PyTorch
    sess = ort.InferenceSession(dst, providers=["CPUExecutionProvider"])
    x = torch.rand(4, 3, 224, 224)
    with torch.no_grad():
        ref = model(x).numpy()
    out = sess.run(None, {"image": x.numpy()})[0]
    err = float(np.abs(ref - out).max())
    print(json.dumps({"onnx": dst, "dim": int(out.shape[1]), "max_abs_diff_vs_torch": err,
                      "weights_sha256": digest}, indent=2))
    assert err < 1e-4, "Keluaran ONNX berbeda dari PyTorch"


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
