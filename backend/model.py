import torch
import torch.nn as nn
import torch.optim as optim
import os
import numpy as np


class LSTMAutoencoder(nn.Module):
    def __init__(self, input_dim=3, hidden_dim=32, latent_dim=16, num_layers=2):
        super(LSTMAutoencoder, self).__init__()
        self.encoder = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
        )
        self.latent_fc = nn.Linear(hidden_dim, latent_dim)
        self.decoder_input_fc = nn.Linear(latent_dim, hidden_dim)
        self.decoder = nn.LSTM(
            input_size=hidden_dim,
            hidden_size=hidden_dim,
            num_layers=num_layers,
            batch_first=True,
        )
        self.output_fc = nn.Linear(hidden_dim, input_dim)

    def forward(self, x):
        enc_out, (h_n, c_n) = self.encoder(x)
        latent = self.latent_fc(enc_out)
        dec_input = self.decoder_input_fc(latent)
        dec_out, _ = self.decoder(dec_input, (h_n, c_n))
        reconstructed = self.output_fc(dec_out)
        return reconstructed


def _generate_normal_sequences(num_samples=500, seq_len=60):
    sequences = []
    for _ in range(num_samples):
        t = np.arange(seq_len)
        vib = 2.5 + 0.5 * np.sin(t * 0.1) + np.random.normal(0, 0.2, seq_len)
        temp = 60.0 + 3.0 * np.sin(t * 0.05) + np.random.normal(0, 0.5, seq_len)
        cur = 15.0 + 2.0 * np.sin(t * 0.08) + np.random.normal(0, 0.3, seq_len)
        seq = np.stack([vib, temp, cur], axis=1)
        sequences.append(seq)
    return np.array(sequences, dtype=np.float32)


def _pretrain_model(model, device, epochs=20, lr=0.001):
    model.train()
    data = _generate_normal_sequences()
    mean = data.mean(axis=(0, 1))
    std = data.std(axis=(0, 1)) + 1e-8
    data_norm = (data - mean) / std

    dataset = torch.FloatTensor(data_norm).to(device)
    criterion = nn.MSELoss()
    optimizer = optim.Adam(model.parameters(), lr=lr)
    batch_size = 32

    for epoch in range(epochs):
        perm = torch.randperm(dataset.size(0))
        total_loss = 0.0
        for i in range(0, dataset.size(0), batch_size):
            idx = perm[i : i + batch_size]
            batch = dataset[idx]
            optimizer.zero_grad()
            output = model(batch)
            loss = criterion(output, batch)
            loss.backward()
            optimizer.step()
            total_loss += loss.item() * batch.size(0)
        avg_loss = total_loss / dataset.size(0)
        if epoch == 0 or (epoch + 1) % 5 == 0:
            print(f"Pretrain Epoch {epoch+1}/{epochs}, Loss: {avg_loss:.6f}")

    model.eval()


def load_or_create_model(model_path=None):
    if model_path is None:
        model_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "model.pth")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = LSTMAutoencoder()
    if os.path.exists(model_path):
        model.load_state_dict(torch.load(model_path, map_location=device))
        print(f"Loaded pretrained model from {model_path}")
    else:
        print("Pretraining LSTM autoencoder on normal sensor data...")
        _pretrain_model(model, device)
        torch.save(model.state_dict(), model_path)
        print(f"Saved pretrained model to {model_path}")
    model.to(device)
    model.eval()
    return model, device


def predict(model, data, device):
    with torch.no_grad():
        tensor_data = torch.FloatTensor(data).to(device)
        if tensor_data.dim() == 2:
            tensor_data = tensor_data.unsqueeze(0)
        reconstructed = model(tensor_data)
        return reconstructed.cpu().numpy()
